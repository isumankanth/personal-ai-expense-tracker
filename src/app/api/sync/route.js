import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import {
  ensureUserCategories,
  enrichExpensesWithCategories,
} from "@/lib/supabase/category-seed";
import { isValidUuid, validateExpenseCreate } from "@/lib/validation/expense";

function safeIsoTimestamp(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/**
 * POST /api/sync
 * Synchronizes batched local-first mutations with Supabase PostgreSQL:
 * - Derives user_id strictly from authenticated session
 * - Deduplicates via stable UUID `id`
 * - Preserves original `created_at` timestamps
 * - Safely resolves concurrent update conflicts using `updated_at`
 */
export async function POST(request) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const deviceId =
    typeof body?.device_id === "string" && body.device_id.trim()
      ? body.device_id.trim().slice(0, 128)
      : "web-default";

  const operations = Array.isArray(body?.operations) ? body.operations.slice(0, 100) : [];
  const syncedAt = new Date().toISOString();

  try {
    const categories = await ensureUserCategories(supabase, user.id);
    const categoryIdSet = new Set(categories.map((c) => c.id));
    const categoryByLowerName = new Map(
      categories.map((c) => [c.name.trim().toLowerCase(), c.id])
    );

    const results = [];

    for (const op of operations) {
      if (!op || op.entity_type !== "expense") {
        continue;
      }

      const entityId = String(op.entity_id || op.payload?.id || "").trim();
      if (!isValidUuid(entityId)) {
        results.push({
          entity_id: entityId || "unknown",
          status: "failed",
          error: "Invalid transaction UUID.",
        });
        continue;
      }

      const { data: existing, error: lookupErr } = await supabase
        .from("expenses")
        .select("id, user_id, created_at, updated_at, deleted_at")
        .eq("id", entityId)
        .maybeSingle();

      if (lookupErr) {
        results.push({
          entity_id: entityId,
          status: "failed",
          error: lookupErr.message || "Database lookup failed.",
        });
        continue;
      }

      if (existing && existing.user_id !== user.id) {
        results.push({
          entity_id: entityId,
          status: "failed",
          error: "Transaction ID ownership mismatch.",
        });
        continue;
      }

      if (op.operation === "delete") {
        if (!existing) {
          results.push({ entity_id: entityId, status: "synced" });
          continue;
        }

        const deletedAt =
          safeIsoTimestamp(op.payload?.deleted_at) || syncedAt;

        const { error: delErr } = await supabase
          .from("expenses")
          .update({ deleted_at: deletedAt })
          .eq("id", entityId)
          .eq("user_id", user.id);

        if (delErr) {
          results.push({
            entity_id: entityId,
            status: "failed",
            error: "Failed to sync deletion.",
          });
        } else {
          results.push({ entity_id: entityId, status: "synced" });
        }
        continue;
      }

      // Operation: upsert
      const payload = op.payload || {};

      // Resolve offline default category IDs (e.g. "cat-food-drinks") by name if needed
      let resolvedCategoryId = payload.category_id || null;
      if (resolvedCategoryId && !categoryIdSet.has(resolvedCategoryId)) {
        const hintName = String(
          payload.category_short_name || payload.category_name || ""
        )
          .split("/")
          .pop()
          .trim()
          .toLowerCase();
        resolvedCategoryId = categoryByLowerName.get(hintName) || null;
      }

      const validation = validateExpenseCreate({
        ...payload,
        id: entityId,
        category_id: resolvedCategoryId,
      });

      if (!validation.valid) {
        results.push({
          entity_id: entityId,
          status: "failed",
          error:
            Object.values(validation.errors)[0] ||
            "Invalid offline expense record.",
        });
        continue;
      }

      const clientCreatedAt = safeIsoTimestamp(payload.created_at);
      const clientUpdatedAt = safeIsoTimestamp(payload.updated_at);

      if (
        existing &&
        clientUpdatedAt &&
        existing.updated_at &&
        Date.parse(existing.updated_at) > Date.parse(clientUpdatedAt)
      ) {
        // Server has a newer version; accept server state safely without overwriting
        results.push({
          entity_id: entityId,
          status: "synced",
          resolution: "server_newer",
        });
        continue;
      }

      const writeRow = {
        ...validation.data,
        id: entityId,
        user_id: user.id,
        created_at: existing?.created_at || clientCreatedAt || syncedAt,
        deleted_at: safeIsoTimestamp(payload.deleted_at),
      };

      const { error: writeErr } = existing
        ? await supabase
            .from("expenses")
            .update(writeRow)
            .eq("id", entityId)
            .eq("user_id", user.id)
        : await supabase.from("expenses").insert(writeRow);

      if (writeErr) {
        results.push({
          entity_id: entityId,
          status: "failed",
          error: writeErr.message || "Failed to persist synced transaction.",
        });
      } else {
        results.push({ entity_id: entityId, status: "synced" });
      }
    }

    // Record device sync checkpoint (non-fatal if sync_metadata table wasn't created yet)
    try {
      await supabase.from("sync_metadata").upsert(
        {
          user_id: user.id,
          device_id: deviceId,
          last_synced_at: syncedAt,
        },
        { onConflict: "user_id,device_id" }
      );
    } catch {
      // Non-fatal metadata write
    }

    const { data: latestExpenses, error: fetchErr } = await supabase
      .from("expenses")
      .select("*")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("expense_date", { ascending: false })
      .order("expense_time", { ascending: false })
      .limit(500);

    if (fetchErr) {
      return NextResponse.json(
        { error: fetchErr.message || "Sync applied mutations but failed to refresh server records." },
        { status: 500 }
      );
    }

    const enriched = enrichExpensesWithCategories(
      latestExpenses || [],
      categories
    );

    return NextResponse.json({
      syncedAt,
      results,
      expenses: enriched,
      categories,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Unexpected error during synchronization." },
      { status: 500 }
    );
  }
}

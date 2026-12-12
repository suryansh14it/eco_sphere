/**
 * Backfill AI validation reports for projects that do not have one.
 *
 *   pnpm ai:backfill          # only projects missing a report
 *   pnpm ai:backfill --all    # refresh every project
 *
 * Uses the deterministic EcoSphere reviewer, so it needs no model key and is
 * safe to run against the live database.
 */

import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config();

async function main() {
  const mongoose = (await import("mongoose")).default;
  const { default: connectDB } = await import("@/lib/mongodb");
  const { default: Project } = await import("@/models/Project");
  const { buildProjectValidationInput, heuristicProjectValidation } = await import(
    "@/lib/project-validation"
  );

  await connectDB();
  const dbName = mongoose.connection.db?.databaseName || "unknown";
  const refreshAll = process.argv.includes("--all");

  const projects = await Project.find(refreshAll ? {} : { aiValidation: { $exists: false } })
    .select("_id title")
    .lean();

  console.log(
    `\n🤖 Writing AI validation reports in "${dbName}" for ${projects.length} project(s)...\n`
  );

  let updated = 0;
  for (const project of projects as any[]) {
    const doc = await Project.findById(project._id);
    if (!doc) continue;

    const validation = heuristicProjectValidation(
      await buildProjectValidationInput(doc.toObject(), String(project._id))
    );
    await Project.updateOne(
      { _id: project._id },
      { $set: { aiValidation: validation } }
    );
    updated += 1;
    console.log(
      `   ${validation.score.toFixed(1)}/10  ${validation.verdict.padEnd(11)} ${project.title}`
    );
  }

  console.log(`\n✅ AI validation ready for ${updated} project(s).\n`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("\n❌ AI validation backfill failed:", err);
  try {
    const mongoose = (await import("mongoose")).default;
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});

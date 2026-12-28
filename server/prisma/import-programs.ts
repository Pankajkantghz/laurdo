import "dotenv/config";
import { prisma } from "../src/loaders/prisma";
import { workoutPrograms } from "../../client/src/features/workouts/programs/workout-programs";
import { distancePrograms } from "../../client/src/features/workouts/programs/distance-programs";
import { sprintPrograms } from "../../client/src/features/workouts/programs/sprint-programs";

async function main() {
  const programs = [...workoutPrograms, ...distancePrograms, ...sprintPrograms.filter(program => ["100m-medium", "400m-medium"].includes(program.id)).map(program => ({ ...program, title: program.title.replace(" · Medium", "") }))];
  for (const program of programs) {
    const { id, ...content } = program;
    await prisma.publishedProgram.upsert({ where: { id }, update: {}, create: { id, published: true, content: { ...content, activityType: program.activityType ?? "GYM" } } });
  }
  console.log(`Imported ${programs.length} existing programs. Existing edits and deletions were preserved.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());

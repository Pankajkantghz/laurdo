import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const staging = process.argv.includes("--target=staging");
const stagingBucket = process.env.R2_STAGING_BUCKET || "laurdo-exercise-media-staging";
if (staging && process.env.R2_BUCKET && process.env.R2_BUCKET !== stagingBucket) {
  console.error("R2_BUCKET differs from the staging bucket. Unset it or set it to R2_STAGING_BUCKET before uploading to staging.");
  process.exit(1);
}
if (staging && stagingBucket === (process.env.R2_PRODUCTION_BUCKET || "laurdo-exercise-media")) {
  console.error("The staging bucket must be separate from the production bucket.");
  process.exit(1);
}
const bucket = staging ? stagingBucket : process.env.R2_BUCKET;
const awsEnv = staging ? { ...process.env, AWS_PROFILE: process.env.R2_STAGING_PROFILE || "laurdo-r2-staging" } : process.env;
const account = process.env.R2_ACCOUNT_ID;
if (!bucket || !/^[a-z0-9][a-z0-9.-]*$/.test(bucket) || !account || !/^[a-f0-9]{32}$/i.test(account)) {
  console.error("Set R2_BUCKET and R2_ACCOUNT_ID before uploading.");
  process.exit(1);
}
const execute = process.argv.includes("--execute");
const folders = ["exercises", "exercise-corrections", "movement"];
const root = fileURLToPath(new URL("../public/", import.meta.url));
for (const folder of folders) {
  const source = `${root}${folder}`;
  if (!existsSync(source) || !readdirSync(source).length) throw new Error(`Missing local media folder: ${folder}`);
}
for (const folder of folders) {
  const result = spawnSync("aws", [...(staging ? ["--profile", awsEnv.AWS_PROFILE] : []), "s3", "sync", `${root}${folder}/`, `s3://${bucket}/${folder}/`,
    "--endpoint-url", `https://${account}.r2.cloudflarestorage.com`, "--region", "auto", "--cache-control", "public, max-age=86400",
    ...(execute ? [] : ["--dryrun"])], { stdio: "inherit", env: awsEnv });
  if (result.error || result.status !== 0) {
    console.error("R2 sync failed. Check the AWS CLI installation and R2 API credentials.");
    process.exit(result.status || 1);
  }
}

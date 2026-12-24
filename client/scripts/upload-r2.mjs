import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const bucket = process.env.R2_BUCKET;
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
  const result = spawnSync("aws", ["s3", "sync", `${root}${folder}/`, `s3://${bucket}/${folder}/`,
    "--endpoint-url", `https://${account}.r2.cloudflarestorage.com`, "--region", "auto", "--cache-control", "public, max-age=86400",
    ...(execute ? [] : ["--dryrun"])], { stdio: "inherit", env: process.env });
  if (result.error || result.status !== 0) {
    console.error("R2 sync failed. Check the AWS CLI installation and R2 API credentials.");
    process.exit(result.status || 1);
  }
}

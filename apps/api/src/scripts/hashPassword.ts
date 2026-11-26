import { stdin as input, stdout as output } from "node:process";
import readline from "node:readline/promises";
import { hashPassword } from "../auth/password.js";

async function main(): Promise<void> {
  const arg = process.argv[2];
  let password = arg;

  if (!password) {
    const rl = readline.createInterface({ input, output });
    password = await rl.question("Enter password to hash for APP_PASSWORD_HASH: ");
    rl.close();
  }

  if (!password.trim()) {
    console.error("Password cannot be empty.");
    process.exit(1);
  }

  const hash = hashPassword(password.trim());
  console.log(`\nAPP_PASSWORD_HASH=${hash}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

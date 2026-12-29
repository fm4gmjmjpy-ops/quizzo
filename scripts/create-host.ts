// Quizmasteraccount aanmaken, of het wachtwoord van een bestaand account opnieuw instellen.
// Gebruik: npm run create-host -- email@voorbeeld.nl "Naam"
// Het wachtwoord wordt gevraagd (verschijnt niet op het scherm en niet in je shellgeschiedenis).
// Zonder terminal (bijv. in een script) kan het via de omgevingsvariabele HOST_PASSWORD.
import "./env";
import readline from "node:readline";
import { createHost, setHostPassword } from "../src/server/auth";
import { createPsmrQuiz } from "../src/server/psmr";
import { runMigrations } from "../src/server/migrate";
import { getPool, q1 } from "../src/server/db";

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    out._writeToOutput = (s: string) => {
      if (s.includes(question)) out.output.write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const [email, name = "Quizmaster"] = process.argv.slice(2);
  if (!email || !email.includes("@")) {
    console.error('Gebruik: npm run create-host -- email@voorbeeld.nl "Naam"');
    process.exitCode = 1;
    return;
  }
  const password = process.env.HOST_PASSWORD || (await askHidden("Wachtwoord (minimaal 8 tekens): "));
  if (password.length < 8) {
    console.error("Het wachtwoord moet minimaal 8 tekens hebben.");
    process.exitCode = 1;
    return;
  }
  await runMigrations();
  const existing = await q1(`SELECT id FROM hosts WHERE email = lower($1)`, [email.trim()]);
  if (existing) {
    await setHostPassword(email, password);
    console.log(`Nieuw wachtwoord ingesteld voor ${email.trim().toLowerCase()}.`);
    return;
  }
  const h = await createHost(email, name, password);
  await createPsmrQuiz(h.id);
  console.log(`Quizmaster aangemaakt: ${h.email} (met voorbeeldquiz).`);
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => getPool().end());

// Sends each employee a fresh password to their own email through your SMTP account.
// Usage: npm run email:credentials -- all  OR  -- somebody@example.com
require("dotenv").config();
const mongoose = require("mongoose"),
  bcrypt = require("bcrypt"),
  crypto = require("node:crypto");
const Employee = require("../models/Employee");
async function run() {
  const target = process.argv[2];
  if (!target || !(target === "all" || /^\S+@\S+\.\S+$/.test(target)))
    throw Error(
      "Usage: npm run email:credentials -- all | employee@example.com",
    );
  const { MONGODB_URI, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } =
    process.env;
  if (
    !MONGODB_URI ||
    !SMTP_HOST ||
    !SMTP_PORT ||
    !SMTP_USER ||
    !SMTP_PASS ||
    !SMTP_FROM
  )
    throw Error(
      "Set MONGODB_URI and SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM in .env",
    );
  const nodemailer = require("nodemailer");
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  await transport.verify();
  await mongoose.connect(MONGODB_URI);
  const employees = await Employee.find({
    role: "employee",
    isActive: true,
    ...(target === "all" ? {} : { email: target.toLowerCase() }),
  }).select("+passwordHash");
  if (!employees.length)
    throw Error("No matching employee accounts found. Import the CSV first.");
  console.log(
    "Sending login details to " +
      employees.length +
      " employee(s). Never share the generated passwords publicly.",
  );
  for (const employee of employees) {
    const password = crypto.randomBytes(21).toString("base64url");
    // Update before sending so the credential is valid at delivery time.
    employee.passwordHash = await bcrypt.hash(password, 12);
    await employee.save();
    try {
      await transport.sendMail({
        from: SMTP_FROM,
        to: employee.email,
        subject: "🎁 Your Office Secret Santa login details",
        text: `Hello ${employee.name},\n\nYou're invited to Office Secret Santa 2026!\n\nLogin username: ${employee.username}\nInitial password: ${password}\n\nOpen the Secret Santa website : https://office-secret-santa-2026-2y1a.onrender.com/ and sign in to draw your mystery name. Keep this password private and do not forward this email.\n\nMerry Christmas! 🎄`,
      });
      console.log("Email sent: " + employee.email);
    } catch (err) {
      console.error(
        "Could not send to " +
          employee.email +
          ". Re-run with this address to issue a fresh password. " +
          err.message,
      );
      process.exitCode = 1;
    }
  }
  await transport.close();
}
run()
  .catch((e) => {
    console.error("Failed:", e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect().catch(() => {}));

export interface DevelopmentAccount {
  id: string;
  email: string;
  penName: string;
  bio: string;
  role: "member" | "owner";
}

type AccountRecord = DevelopmentAccount & { password: string };

// In-memory mock only. Credentials disappear when the page is reloaded.
// Never use this adapter for real accounts or production authentication.
const accounts = new Map<string, AccountRecord>();

export function registerDevelopmentAccount(input: {
  email: string;
  password: string;
  penName: string;
}): DevelopmentAccount {
  const email = input.email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Format email belum benar.");
  if (input.password.length < 8) throw new Error("Kata sandi minimal 8 karakter.");
  if (input.penName.trim().length < 2) throw new Error("Nama pena minimal 2 karakter.");
  if (accounts.has(email)) throw new Error("Email ini sudah terdaftar di sesi uji coba.");
  const account: AccountRecord = {
    id: `dev-user-${crypto.randomUUID()}`,
    email,
    penName: input.penName.trim(),
    bio: "",
    role: "member",
    password: input.password,
  };
  accounts.set(email, account);
  const { password: _password, ...publicAccount } = account;
  return publicAccount;
}

export function loginDevelopmentAccount(emailInput: string, password: string): DevelopmentAccount {
  const email = emailInput.trim().toLowerCase();
  const account = accounts.get(email);
  if (!account || account.password !== password) {
    throw new Error("Email atau kata sandi tidak cocok dalam sesi uji coba ini.");
  }
  const { password: _password, ...publicAccount } = account;
  return publicAccount;
}

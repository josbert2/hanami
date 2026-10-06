import type { SignedInAccount } from "@/api/types";

export const planLabel = (account: SignedInAccount | null) => (account?.plan === "stripe_subscription" ? "Suscripción" : (account?.plan ?? ""));

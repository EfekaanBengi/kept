import { SignInGate } from "@/components/sign-in-gate";

export default function MyGroupsPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Gruplarım</h1>
      <SignInGate reason="Gruplarını görmek için giriş yap.">
        <div className="card text-muted">Katıldığın gruplar yakında burada.</div>
      </SignInGate>
    </section>
  );
}

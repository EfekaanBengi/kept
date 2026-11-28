import { SignInGate } from "@/components/sign-in-gate";

export default function CreatePage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Grup oluştur</h1>
      <SignInGate reason="Grup oluşturmak için giriş yap.">
        <div className="card text-muted">Grup oluşturma formu yakında burada.</div>
      </SignInGate>
    </section>
  );
}

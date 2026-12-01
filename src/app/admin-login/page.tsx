import { AdminLoginForm } from "./form";

export const metadata = { title: "Вхід для власника" };

export default function AdminLoginPage() {
  return (
    <div className="mx-auto max-w-sm py-10">
      <h1 className="text-2xl font-semibold">Вхід для власника</h1>
      <AdminLoginForm />
    </div>
  );
}

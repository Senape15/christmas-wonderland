import { AdminResourcePage } from "@/components/admin/AdminResourcePage";

export const instant = false;

export default function AdminPhotosPage() {
  return (
    <AdminResourcePage
      resourceKeys={["user_photos"]}
      title="Fotografie"
      description="Le foto degli utenti sono in un bucket privato e si aprono tramite URL firmati e scadono. Le immagini caricate dagli amministratori nelle sezioni con image_url usano invece URL pubblici."
    />
  );
}

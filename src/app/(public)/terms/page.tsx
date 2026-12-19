import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/layout/legal-page";

export const metadata: Metadata = {
  title: "Ketentuan Layanan",
  description:
    "Ketentuan layanan TeknikalID — syarat dan ketentuan penggunaan platform analisa teknikal saham IDX.",
  alternates: { canonical: "/terms" },
};

export const revalidate = 86400;

export default function TermsPage() {
  return (
    <LegalPage title="Ketentuan Layanan" updatedAt="Terakhir diperbarui: Desember 2026">
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">1. Penerimaan Ketentuan</h2>
        <p>
          Dengan mengakses dan menggunakan TeknikalID, Anda menyetujui untuk terikat oleh ketentuan
          layanan ini. Apabila Anda tidak menyetujui bagian mana pun dari ketentuan ini, mohon
          untuk tidak melanjutkan penggunaan situs ini.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">2. Penggunaan Layanan</h2>
        <p>
          TeknikalID menyediakan data analisa teknikal, panduan edukasi pasar modal, serta alat
          bantu riset saham Bursa Efek Indonesia (IDX) untuk penggunaan personal dan non-komersial.
          Pengguna dilarang untuk:
        </p>
        <ul className="list-disc list-inside space-y-1">
          <li>Menggunakan skrip otomatis untuk melakukan scraping atau unduh massal data situs</li>
          <li>Mengganggu stabilitas server, membebani API secara berlebihan, atau mencoba akses tidak sah</li>
          <li>Mendistribusikan ulang konten atau data dari TeknikalID untuk tujuan komersial tanpa izin</li>
          <li>Menggunakan layanan untuk aktivitas yang melanggar hukum di Republik Indonesia</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">3. Hak Kekayaan Intelektual</h2>
        <p>
          Desain antarmuka, kode aplikasi, artikel Akademi, dan penyusunan analisis pada
          TeknikalID merupakan kekayaan intelektual TeknikalID. Data harga pasar bersumber dari
          penyedia data pihak ketiga dan tunduk pada ketentuan masing-masing penyedia.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">4. Bukan Nasihat Keuangan</h2>
        <p>
          Seluruh materi di TeknikalID bersifat edukatif dan informasional, bukan rekomendasi beli
          atau jual efek. Silakan baca halaman{" "}
          <Link href="/disclaimer" className="text-accent hover:underline">
            Disclaimer
          </Link>{" "}
          dan{" "}
          <Link href="/metodologi" className="text-accent hover:underline">
            Metodologi
          </Link>{" "}
          kami sebelum mengambil keputusan investasi.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">5. Batasan Tanggung Jawab</h2>
        <p>
          Layanan disediakan sebagaimana adanya (&ldquo;as is&rdquo;) tanpa jaminan bebas kesalahan
          atau keterlambatan data. TeknikalID tidak bertanggung jawab atas kerugian finansial
          langsung maupun tidak langsung yang timbul dari keputusan trading atau investasi Anda.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">6. Perubahan Ketentuan</h2>
        <p>
          Kami dapat memperbarui ketentuan ini sewaktu-waktu. Penggunaan situs secara berkelanjutan
          setelah pembaruan dianggap sebagai persetujuan atas ketentuan terbaru.
        </p>
      </section>
    </LegalPage>
  );
}

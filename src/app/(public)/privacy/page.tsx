import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/layout/legal-page";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description:
    "Kebijakan privasi TeknikalID — penjelasan transparan mengenai data akun, analitik, pembayaran, dan cookie periklanan Google AdSense.",
  alternates: { canonical: "/privacy" },
};

export const revalidate = 86400;

export default function PrivacyPage() {
  return (
    <LegalPage title="Kebijakan Privasi" updatedAt="Terakhir diperbarui: Desember 2026">
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">1. Ringkasan</h2>
        <p>
          TeknikalID menghormati privasi Anda. Kebijakan ini menjelaskan data apa saja yang kami
          proses saat Anda membaca artikel edukasi, memantau data pasar IDX, mendaftar akun,
          atau berlangganan layanan Bot Telegram di{" "}
          <span className="font-medium text-text-primary">teknikal.id</span>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">2. Data yang Kami Kumpulkan</h2>
        <ul className="list-disc list-inside space-y-1.5">
          <li>
            <strong>Pengunjung tanpa login:</strong> Anda dapat mengakses chart, screener, artikel
            Akademi, dan berita pasar tanpa mendaftar. Kami mencatat metrik agregat pihak pertama
            (tampilan halaman, sumber rujukan, jenis perangkat, dan wilayah perkiraan) tanpa
            menyimpan riwayat penelusuran individu lintas situs.
          </li>
          <li>
            <strong>Akun terdaftar:</strong> Jika Anda mendaftar atau masuk menggunakan email atau
            Google OAuth, kami menyimpan nama, alamat email, serta preferensi watchlist, portofolio,
            dan trading plan yang Anda buat sendiri.
          </li>
          <li>
            <strong>Pembayaran &amp; Bot Telegram:</strong> Transaksi paket berbayar diproses oleh
            mitra gerbang pembayaran resmi (Midtrans) sesuai standar keamanan mereka. Kami hanya
            menyimpan status langganan dan ID akun Telegram yang Anda hubungkan.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">
          3. Cookie &amp; Periklanan Pihak Ketiga (Google AdSense)
        </h2>
        <p>
          Kami menggunakan cookie esensial untuk menjaga sesi login tetap aman. Selain itu, halaman
          artikel dan edukasi di TeknikalID dapat menampilkan iklan melalui{" "}
          <strong>Google AdSense</strong>. Vendor pihak ketiga, termasuk Google, menggunakan
          cookie untuk menayangkan iklan berdasarkan kunjungan Anda sebelumnya ke situs ini atau
          situs lain di internet.
        </p>
        <p>
          Penggunaan cookie periklanan oleh Google memungkinkan Google dan mitranya menayangkan
          iklan yang relevan kepada Anda. Anda dapat menonaktifkan iklan yang dipersonalisasi
          kapan saja melalui{" "}
          <a
            href="https://adssettings.google.com"
            className="text-accent hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Pengaturan Iklan Google
          </a>{" "}
          atau mempelajari kebijakan teknologi iklan Google di{" "}
          <a
            href="https://policies.google.com/technologies/ads"
            className="text-accent hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Kebijakan Teknologi &amp; Privasi Google
          </a>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">4. Layanan Data Pasar</h2>
        <p>
          Data harga saham IDX bersumber dari penyedia data pihak ketiga (Yahoo Finance).
          Interaksi Anda di TeknikalID tidak mengirimkan data pribadi Anda kepada penyedia data
          pasar tersebut.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">5. Hak Anda &amp; Penghapusan Data</h2>
        <p>
          Anda berhak meminta akses, pembaruan, atau penghapusan data akun Anda kapan saja. Kami
          tidak menjual atau menyewakan data pribadi Anda kepada pihak ketiga mana pun.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-text-primary">6. Perubahan &amp; Kontak</h2>
        <p>
          Kami dapat memperbarui kebijakan privasi ini sewaktu-waktu seiring pembaruan fitur atau
          kepatuhan regulasi. Pertanyaan mengenai privasi dapat dikirimkan ke{" "}
          <a href="mailto:support@teknikal.id" className="text-accent hover:underline">
            support@teknikal.id
          </a>{" "}
          atau melalui halaman{" "}
          <Link href="/kontak" className="text-accent hover:underline">
            Kontak
          </Link>
          .
        </p>
      </section>
    </LegalPage>
  );
}

import Link from "next/link";

export function PiedDePage({ className = "" }: { className?: string }) {
  return (
    <footer className={`px-6 py-6 text-center text-xs leading-relaxed text-texte-3 ${className}`}>
      <p>
        Carburant + est une application gratuite de Code Commun, sans publicité ni pistage. Données : Ministère de
        l&apos;Économie (licence ouverte).
      </p>
      <p className="mt-2">
        <Link href="/a-propos" className="underline underline-offset-2 hover:text-texte">
          À propos et vie privée
        </Link>
      </p>
    </footer>
  );
}

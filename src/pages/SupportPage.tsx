
export default function SupportPage() {
  const email = "support.lipaafrican@gmail.com";

  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F5F0] p-5">
      <section className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl">
        <h1 className="text-3xl font-black text-gray-900">
          Support LIPA AFRICAN
        </h1>

        <p className="mt-4 text-gray-700">
          Un problème ou une question ? Contactez notre équipe.
        </p>

        <div className="mt-8 rounded-2xl bg-gray-50 p-5">
          <h2 className="text-lg font-bold text-gray-900">
            Support par e-mail
          </h2>

          <p className="mt-2 break-all text-gray-700">{email}</p>

          <a
            href={`https://mail.google.com/mail/?view=cm&fs=1&to=${email}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block rounded-xl bg-[#D6A928] px-7 py-4 font-black text-gray-900"
          >
            Écrire au support LIPA
          </a>
        </div>

        <div className="mt-5 rounded-2xl bg-gray-50 p-5">
          <h2 className="text-lg font-bold text-gray-900">
            Support par WhatsApp
          </h2>

          <p className="mt-2 text-gray-700">
            +257 66 77 35 74
          </p>

          <a
            href="https://wa.me/25766773574"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block rounded-xl bg-green-600 px-7 py-4 font-black text-white"
          >
            Contacter sur WhatsApp
          </a>
        </div>

        <p className="mt-6 text-sm text-gray-500">
          LIPA AFRICAN All for APP
        </p>
      </section>
    </main>
  );
}

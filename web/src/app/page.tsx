import Link from "next/link";

// SSG: built once, no request data
export const dynamic = "force-static";

const steps = [
  { title: "Pick a slot", text: "Search by doctor or clinic and see which times are still free." },
  { title: "Book it", text: "Log in, give a short reason, and the slot is yours. One student per slot." },
  { title: "Get confirmed", text: "Clinic staff confirm the appointment and you see the status on your dashboard." },
];

export default function HomePage() {
  return (
    <div className="space-y-12">
      <section className="max-w-2xl space-y-5">
        <h1 className="sm:text-4xl">Book a campus clinic appointment</h1>
        <p className="text-lg text-muted">
          See the free time slots of doctors at the CUI medical centre and reserve one online.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/resources" className="btn">
            Browse clinic slots
          </Link>
          <Link href="/dashboard" className="btn-outline">
            My appointments
          </Link>
        </div>
      </section>
      <section aria-labelledby="how" className="space-y-4">
        <h2 id="how">How it works</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="panel">
              <p className="font-semibold">
                {index + 1}. {step.title}
              </p>
              <p className="mt-2 text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

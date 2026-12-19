import { Link } from 'react-router-dom'
import { ArrowRight, Compass } from 'lucide-react'
import Badge from './Badge.jsx'
import Reveal from './Reveal.jsx'

/**
 * Module-neutral "foundation ready" scaffold page.
 * Event and Administration each supply their own copy and feature list;
 * no business logic lives here.
 *
 * A feature entry becomes a router link when it supplies `to`, so a module can
 * point a card at the page that implements it. Entries without `to` stay inert
 * placeholders.
 */
function ModulePlaceholder({ eyebrow, title, lead, status, features = [], sourcePath, handover }) {
  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-5 border-b border-edge-subtle pb-6">
        <div className="flex max-w-readable flex-col gap-3">
          {eyebrow && (
            <span className="font-mono text-xs uppercase tracking-[0.16em] text-brand-400">
              {eyebrow}
            </span>
          )}
          <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem]">{title}</h1>
          <p className="text-[1.0625rem] text-muted">{lead}</p>
        </div>
        {status && (
          <Badge variant="success" dot>
            {status}
          </Badge>
        )}
      </header>

      <section className="mt-10">
        <h2 className="mb-2 text-xl">Planned capabilities</h2>
        <p className="mb-6 text-sm text-subtle">
          {features.some((feature) => feature.to)
            ? 'Open an available capability, or pick up an unimplemented one below.'
            : 'Visual placeholders only — no functionality is implemented at this stage.'}
        </p>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, index) => (
            <Reveal
              as="li"
              key={feature.name}
              delay={index * 40}
              className={`group flex flex-col gap-3 rounded-md border p-5 ${
                feature.to
                  ? 'relative border-edge-subtle bg-surface-1 transition duration-base ease-standard hover:border-edge hover:bg-surface-2 has-[a:focus-visible]:border-brand-400'
                  : 'border-edge-subtle bg-surface-1 hover:border-edge hover:bg-surface-2'
              }`}
            >
              <span
                className="grid size-10 place-items-center rounded-sm bg-brand-500/10 text-brand-400"
                aria-hidden="true"
              >
                <feature.icon size={20} strokeWidth={1.6} />
              </span>
              <h3 className="text-[1.0625rem]">{feature.name}</h3>
              <p className="text-sm text-subtle">{feature.hint}</p>
              {feature.to ? (
                <span className="mt-auto inline-flex items-center gap-2 border-t border-edge-subtle pt-3 text-sm font-medium text-brand-400">
                  Open
                  <ArrowRight
                    size={15}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="transition-transform duration-base ease-standard group-hover:translate-x-[3px] motion-reduce:group-hover:translate-x-0"
                  />
                </span>
              ) : (
                <span className="mt-auto border-t border-edge-subtle pt-3 font-mono text-xs uppercase tracking-[0.1em] text-faint">
                  Not implemented
                </span>
              )}

              {feature.to && (
                <Link
                  to={feature.to}
                  className="absolute inset-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400"
                >
                  <span className="sr-only">Open {feature.name}</span>
                </Link>
              )}
            </Reveal>
          ))}
        </ul>
      </section>

      <Reveal className="mt-10 flex flex-col gap-4 rounded-md border border-edge bg-surface-1 bg-linear-140 from-brand-700/15 to-70% to-transparent p-6 sm:flex-row">
        <Compass size={24} strokeWidth={1.6} className="shrink-0 text-brand-400" aria-hidden="true" />
        <div>
          <h2 className="mb-2 text-[1.0625rem]">Development starts here</h2>
          <p className="max-w-readable text-sm text-muted">{handover}</p>
          {sourcePath && (
            <code className="mt-3 inline-block rounded-sm border border-edge-subtle bg-surface-3 px-3 py-1 font-mono text-xs text-brand-300">
              {sourcePath}
            </code>
          )}
        </div>
      </Reveal>
    </div>
  )
}

export default ModulePlaceholder

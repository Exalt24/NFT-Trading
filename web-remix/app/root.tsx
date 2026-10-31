import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useNavigation,
} from 'react-router';
import type { Route } from './+types/root';
import './app.css';

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function Header() {
  return (
    <header className="border-b border-dark-border bg-dark-card">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link to="/" className="text-lg font-bold text-white">
          NFT Marketplace
        </Link>
        <span className="text-xs text-slate-400">Remix client</span>
      </div>
    </header>
  );
}

/** A thin bar under the header while a navigation or a form submission is in flight. */
function NavigationProgress() {
  const navigation = useNavigation();
  const busy = navigation.state !== 'idle';
  return (
    <div className="h-1 overflow-hidden bg-transparent" aria-hidden={!busy}>
      {busy && (
        <div
          role="progressbar"
          aria-label="Loading"
          className="h-full w-1/3 bg-primary"
          style={{ animation: 'route-progress 1s ease-in-out infinite' }}
        />
      )}
    </div>
  );
}

export default function App() {
  const navigation = useNavigation();
  return (
    <>
      <Header />
      <NavigationProgress />
      <main
        className={`mx-auto max-w-6xl px-4 py-6 transition-opacity ${navigation.state === 'loading' ? 'opacity-60' : 'opacity-100'}`}
      >
        <Outlet />
      </main>
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let status = 500;
  let title = 'Something went wrong';
  let message = 'An unexpected error occurred.';

  if (isRouteErrorResponse(error)) {
    status = error.status;
    const body = error.data as { message?: unknown } | undefined;
    if (typeof body?.message === 'string') message = body.message;
    if (error.status === 404) {
      title = 'Not found';
      if (typeof body?.message !== 'string') message = 'There is no page at this address.';
    } else if (error.status === 503 || error.status === 502) {
      title = 'Backend unavailable';
    }
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-10" role="alert">
        <p className="text-sm text-slate-400">Error {status}</p>
        <h1 className="mt-1 text-2xl font-bold text-white">{title}</h1>
        <p className="mt-2 text-slate-300">{message}</p>
        <Link to="/" className="mt-6 inline-block rounded bg-primary px-4 py-2 text-sm font-semibold text-white">
          Back to listings
        </Link>
      </main>
    </>
  );
}

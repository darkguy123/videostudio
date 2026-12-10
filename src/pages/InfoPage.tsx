import { Link, useParams } from 'react-router-dom';
import { Logo } from '../components/Logo';

const pages: Record<string, { title: string; body: string[] }> = {
  about: { title: 'About', body: ['Cartoon Explainer Studio is a free, open-source, browser-based 3D cartoon explainer creator built on React, Three.js and Supabase free tier.', 'It is under active development; see the roadmap in the repository docs.'] },
  docs: { title: 'Documentation', body: ['Setup, architecture, licences and the database schema are documented in the docs/ folder of the repository: ARCHITECTURE.md, LICENCES.md, INTEGRATION_PLAN.md and DEPLOYMENT.md.'] },
  privacy: { title: 'Privacy Policy', body: ['We store your email, display name and the projects/assets you create in a Supabase database protected by row-level security so only you can read them.', 'Video rendering happens in your browser; videos are not sent to third-party processors. You can delete your projects at any time from the dashboard.', 'This is a template policy – the site operator should review and adapt it before public launch.'] },
  terms: { title: 'Terms of Service', body: ['The service is provided free of charge, as is, without warranty and with usage limits imposed by free-tier infrastructure.', 'You are responsible for the content you upload and for having the rights to it.', 'This is a template – the site operator should review and adapt it before public launch.'] },
  contact: { title: 'Contact', body: ['Please open an issue in the project repository. (The operator should replace this with a real contact address before launch.)'] },
};

export default function InfoPage() {
  const { slug = '' } = useParams();
  const p = pages[slug];
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Logo />
      {p ? (<><h1 className="mt-10 text-3xl font-bold text-white">{p.title}</h1>
        {p.body.map((t) => <p key={t} className="mt-4 text-slate-400">{t}</p>)}</>) : <h1 className="mt-10 text-3xl font-bold text-white">Page not found</h1>}
      <Link to="/" className="btn-secondary mt-8">Back home</Link>
    </div>
  );
}

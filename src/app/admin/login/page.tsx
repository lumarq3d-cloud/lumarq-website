import type { Metadata } from 'next';
import { LoginForm } from './LoginForm';
import { AuthCard } from '@/components/admin/AuthCard';
export const metadata: Metadata = { title: 'Dashboard sign in', robots: { index: false } };
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <AuthCard title="Sign in to the dashboard"><LoginForm linkError={error === 'link'} /></AuthCard>;
}

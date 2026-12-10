import type { Metadata } from 'next';
import FreeSessionClient from '@/components/FreeSessionClient';

export const metadata: Metadata = {
  title: 'Free U10 Soccer Training Session | AB3 Soccer Activity Library',
  description: 'Three free U10 soccer activities for players who chase the ball and bunch together. Develop width, depth, spatial awareness and supporting movement. Download the session without an account.',
  alternates: { canonical: 'https://activities.ab3soccer.com/free-session' },
  robots: { index: true, follow: true },
};
export default function FreeSessionPage() {
  return <FreeSessionClient />;
}

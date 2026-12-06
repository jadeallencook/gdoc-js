import type { Metadata } from 'next';

import { ConnectScreen } from '@/components/screens/connect-screen';

export const metadata: Metadata = { title: 'Connect your site' };

export default function ConnectPage() {
    return <ConnectScreen />;
}

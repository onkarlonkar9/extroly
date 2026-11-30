import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { StartupSplash } from '../../src/features/auth/components/StartupSplash';

export default function SplashScreen(): React.JSX.Element {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => router.replace('/(auth)/welcome'), 850);
    return () => clearTimeout(timer);
  }, [router]);

  return <StartupSplash />;
}

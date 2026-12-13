'use client';

import { useEffect } from 'react';

export default function LegacyLabPage() {
  useEffect(() => {
    window.location.replace(`/lab/${window.location.search}${window.location.hash}`);
  }, []);

  return <p>The System Design Lab has moved. <a href="/lab/">Open the Lab</a>.</p>;
}

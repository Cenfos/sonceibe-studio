'use client';

import { useState } from 'react';
import { StoreProvider } from '@/lib/store';
import { AudioEngineProvider } from '@/lib/audio-engine-context';
import { StudioUserProvider, type StudioAccount } from '@/lib/studio-user-context';
import { WorkspaceSync } from '@/components/workspace-sync';
import { AppShell } from '@/components/app-shell';
import type { DeviceProject } from '@/components/home/device-project-library';

function StudioSession() {
  const [projectTab, setProjectTab] = useState('studio');
  const [selectedProjects, setSelectedProjects] = useState<DeviceProject[]>([]);
  const [selectedVideoFolder, setSelectedVideoFolder] = useState<File[] | null>(null);
  return (
    <AudioEngineProvider>
      <AppShell
        projectTab={projectTab}
        setProjectTab={setProjectTab}
        selectedProjects={selectedProjects}
        setSelectedProjects={setSelectedProjects}
        selectedVideoFolder={selectedVideoFolder}
        setSelectedVideoFolder={setSelectedVideoFolder}
      />
    </AudioEngineProvider>
  );
}

export function StudioClient({ userId, account }: { userId: string; account?: StudioAccount }) {
  const storageKey = `sonceibe-projects-v2:${userId}`;

  return (
    <StudioUserProvider userId={userId} account={account}>
      <StoreProvider key={userId} storageKey={storageKey} migrateLegacy={userId === 'owner'}>
        <WorkspaceSync />
        <StudioSession />
      </StoreProvider>
    </StudioUserProvider>
  );
}

import React, { useEffect } from 'react';
import { ArrowUpRight } from 'lucide-react';
import ProjectShowcase from '../components/ProjectShowcase';
import { storageService } from '../services/storageService';
import { personalInfo } from '../data/personalInfo';
import { analytics } from '../utils/dataManager';

export default function Home() {
  useEffect(() => {
    analytics.incrementPageView('home');
    analytics.trackUniqueVisitor();
  }, []);

  const profile = storageService.getData('personalInfo') || personalInfo;
  return (
    <>
      <ProjectShowcase name={profile.name || personalInfo.name} />
      <section className="site-section site-evidence" aria-labelledby="evidence-heading">
        <div>
          <h2 id="evidence-heading">Sonuçları yeniden üret.</h2>
          <p>Demo, yöntem ve doğrulama kayıtlarına aynı yerden ulaş.</p>
        </div>
        <div className="site-evidence__links">
          <a href="https://github.com/mertacar-git/mission-control/blob/main/docs/CASE_STUDY.md">FLW VECTOR mühendislik vaka çalışması <ArrowUpRight size={17} aria-hidden="true" /></a>
          <a href="https://mertacar-git.github.io/space-lab/farshore/grid-results.csv">FARSHORE · Altı güç ağı deneyi <ArrowUpRight size={17} aria-hidden="true" /></a>
          <a href={process.env.PUBLIC_URL + '/lab/index.html'}>Etkileşimli havacılık laboratuvarı <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
      </section>
    </>
  );
}

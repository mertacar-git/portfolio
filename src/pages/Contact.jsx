import React, { useEffect } from 'react';
import { ArrowUpRight, Github, Mail } from 'lucide-react';
import { storageService } from '../services/storageService';
import { personalInfo } from '../data/personalInfo';
import { analytics } from '../utils/dataManager';

export default function Contact() {
  useEffect(() => {
    analytics.incrementPageView('contact');
    analytics.trackUniqueVisitor();
  }, []);

  const profile = storageService.getData('personalInfo') || personalInfo;
  return (
    <section className="site-section site-contact" aria-labelledby="contact-title">
      <div className="site-page-heading">
        <h1 id="contact-title">İletişim</h1>
        <p>Yazılım projeleri ve iş birliği hakkında e-posta veya GitHub üzerinden ulaşabilirsin.</p>
      </div>
      <div className="site-contact__links">
        <a href={'mailto:' + (profile.email || personalInfo.email)}>
          <Mail size={22} aria-hidden="true" /><strong>E-posta yaz</strong><ArrowUpRight size={18} aria-hidden="true" />
        </a>
        <a href="https://github.com/mertacar-git">
          <Github size={22} aria-hidden="true" /><strong>GitHub profili</strong><ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

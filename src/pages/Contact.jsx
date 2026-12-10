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
        <h1 id="contact-title">Contact</h1>
        <p>For project questions and collaboration, reach me by email or on GitHub.</p>
      </div>
      <div className="site-contact__links">
        <a href={'mailto:' + (profile.email || personalInfo.email)}>
          <Mail size={22} aria-hidden="true" /><strong>Send an email</strong><ArrowUpRight size={18} aria-hidden="true" />
        </a>
        <a href="https://github.com/mertacar-git">
          <Github size={22} aria-hidden="true" /><strong>GitHub profile</strong><ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

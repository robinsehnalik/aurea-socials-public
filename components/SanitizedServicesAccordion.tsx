'use client';

/**
 * Sanitized Two-Level Deep-Linkable Services Accordion
 *
 * Extracted from aurea-socials.com (Aurea Socials)
 * Demonstrates URL search-parameter deep-linking (?section=<id> and ?service=<id>)
 * that expands nested categories and scrolls smoothly with dynamic sticky-header
 * height compensation.
 */

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export interface ServiceDetail {
  id: string;
  title: string;
  paragraphs: string[];
  deliverables: string[];
}

export interface ServiceCategory {
  id: string;
  title: string;
  services: ServiceDetail[];
}

interface SanitizedServicesAccordionProps {
  categories: ServiceCategory[];
  stickyHeaderId?: string;
}

function scrollWithHeaderOffset(targetEl: HTMLElement, stickyHeaderId: string) {
  const header = document.getElementById(stickyHeaderId);
  const headerHeight = header ? header.offsetHeight : 140;
  const rect = targetEl.getBoundingClientRect();
  const targetY = window.scrollY + rect.top - headerHeight - 20;

  window.scrollTo({
    top: Math.max(0, targetY),
    behavior: 'smooth',
  });
}

export default function SanitizedServicesAccordion({
  categories,
  stickyHeaderId = 'article-header',
}: SanitizedServicesAccordionProps) {
  const [openCategories, setOpenCategories] = useState<string[]>(() =>
    categories.map((cat) => cat.id)
  );
  const [openServices, setOpenServices] = useState<string[]>([]);
  const serviceRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    let sectionTimer: ReturnType<typeof setTimeout> | undefined;
    let serviceTimer: ReturnType<typeof setTimeout> | undefined;

    const sectionParam = searchParams?.get('section');
    const serviceParam = searchParams?.get('service');

    if (sectionParam && categories.some((c) => c.id === sectionParam)) {
      setOpenCategories((prev) => Array.from(new Set([...prev, sectionParam])));
      sectionTimer = setTimeout(() => {
        const sectionEl = document.getElementById(sectionParam);
        if (sectionEl) {
          scrollWithHeaderOffset(sectionEl, stickyHeaderId);
        }
      }, 150);
    }

    if (serviceParam) {
      const parentCategory = categories.find((cat) =>
        cat.services.some((srv) => srv.id === serviceParam)
      );

      if (parentCategory) {
        setOpenCategories((prev) => Array.from(new Set([...prev, parentCategory.id])));
        setOpenServices((prev) => Array.from(new Set([...prev, serviceParam])));

        serviceTimer = setTimeout(() => {
          const targetEl =
            document.getElementById(serviceParam) ?? serviceRefs.current[serviceParam];
          if (targetEl) {
            scrollWithHeaderOffset(targetEl, stickyHeaderId);
          }
        }, 180);
      }
    }

    return () => {
      clearTimeout(sectionTimer);
      clearTimeout(serviceTimer);
    };
  }, [pathname, searchParams, categories, stickyHeaderId]);

  const toggleCategory = (categoryId: string) => {
    setOpenCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const toggleService = (serviceId: string) => {
    setOpenServices((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  return (
    <div>
      {categories.map((category) => {
        const isCategoryOpen = openCategories.includes(category.id);

        return (
          <section key={category.id} id={category.id}>
            <button
              type="button"
              aria-expanded={isCategoryOpen}
              onClick={() => toggleCategory(category.id)}
            >
              {category.title}
            </button>

            {isCategoryOpen && (
              <div>
                {category.services.map((service) => {
                  const isServiceOpen = openServices.includes(service.id);

                  return (
                    <div key={service.id} id={service.id}>
                      <button
                        type="button"
                        aria-expanded={isServiceOpen}
                        onClick={() => toggleService(service.id)}
                      >
                        {service.title}
                      </button>

                      <div
                        ref={(el) => {
                          serviceRefs.current[service.id] = el;
                        }}
                        hidden={!isServiceOpen}
                      >
                        {service.paragraphs.map((text, idx) => (
                          <p key={idx}>{text}</p>
                        ))}
                        {service.deliverables.length > 0 && (
                          <ul>
                            {service.deliverables.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

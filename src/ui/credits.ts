import './credits.css';

export interface Credit {
  asset: string;
  author: string;
  sourceLabel: string;
  url: string;
  license: string;
  licenseUrl: string;
  note?: string;
}

const CC_BY = 'https://creativecommons.org/licenses/by/4.0/';
const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/';

/** Reprend public/assets/CREDITS.md : auteur, lien et licence de chaque asset. */
export const CREDITS: readonly Credit[] = [
  {
    asset: 'Kiri 86',
    author: 'Daniel Zhabotinsky (@DanielZhabotinsky)',
    sourceLabel: 'Sketchfab',
    url: 'https://sketchfab.com/3d-models/kiri-86-low-poly-model-5c17c582ef9549798f694b660feea42a',
    license: 'CC BY 4.0',
    licenseUrl: CC_BY,
    note: 'Mis à l\'échelle et animé pour driving-test.',
  },
  {
    asset: 'Car Kit 3.1',
    author: 'Kenney',
    sourceLabel: 'Kenney',
    url: 'https://kenney.nl/assets/car-kit',
    license: 'CC0 1.0',
    licenseUrl: CC0,
  },
  {
    asset: 'Asphalt 031',
    author: 'ambientCG',
    sourceLabel: 'ambientCG',
    url: 'https://ambientcg.com/view?id=Asphalt031',
    license: 'CC0 1.0',
    licenseUrl: CC0,
  },
  {
    asset: 'Grass 004',
    author: 'ambientCG',
    sourceLabel: 'ambientCG',
    url: 'https://ambientcg.com/view?id=Grass004',
    license: 'CC0 1.0',
    licenseUrl: CC0,
  },
];

export interface CreditsControl {
  destroy(): void;
}

/** Bouton « Crédits » et panneau d'attribution. Le bouton est ajouté à `anchor`. */
export function mountCreditsControl(anchor: HTMLElement): CreditsControl {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'credits-link';
  button.textContent = 'Crédits';
  button.setAttribute('aria-expanded', 'false');
  let panel: HTMLElement | null = null;

  const close = () => {
    panel?.remove();
    panel = null;
    button.setAttribute('aria-expanded', 'false');
  };

  button.addEventListener('click', () => {
    if (panel) {
      close();
      return;
    }
    panel = createCreditsPanel(close);
    anchor.ownerDocument.body.append(panel);
    button.setAttribute('aria-expanded', 'true');
  });

  anchor.append(button);

  return {
    destroy() {
      close();
      button.remove();
    },
  };
}

function createCreditsPanel(onClose: () => void): HTMLElement {
  const panel = document.createElement('aside');
  panel.className = 'credits-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Crédits');

  const title = document.createElement('p');
  title.className = 'credits-panel__title';
  title.textContent = 'Crédits';

  const intro = document.createElement('p');
  intro.className = 'credits-panel__intro';
  intro.textContent =
    'La Kiri 86 est sous licence CC BY 4.0 : l\'attribution est obligatoire. Les autres assets sont en CC0.';

  const list = document.createElement('ul');
  list.className = 'credits-panel__list';
  for (const entry of CREDITS) list.append(renderCredit(entry));

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'credits-panel__close';
  close.textContent = 'Fermer';
  close.addEventListener('click', onClose);

  panel.append(title, intro, list, close);
  return panel;
}

function renderCredit(entry: Credit): HTMLLIElement {
  const item = document.createElement('li');
  item.className = 'credits-panel__item';

  const name = document.createElement('p');
  name.className = 'credits-panel__asset';
  name.textContent = entry.asset;

  const author = document.createElement('p');
  author.className = 'credits-panel__meta';
  author.textContent = entry.author;

  const links = document.createElement('p');
  links.className = 'credits-panel__meta';
  links.append(externalLink(entry.url, entry.sourceLabel), ' · ', externalLink(entry.licenseUrl, entry.license));

  item.append(name, author, links);
  if (entry.note) {
    const note = document.createElement('p');
    note.className = 'credits-panel__meta';
    note.textContent = entry.note;
    item.append(note);
  }
  return item;
}

function externalLink(href: string, label: string): HTMLAnchorElement {
  const link = document.createElement('a');
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = label;
  return link;
}

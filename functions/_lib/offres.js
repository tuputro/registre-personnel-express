/* Doit rester identique aux offres de config.js */
export const MARQUE = 'Registre du Personnel Express';
export const OFFRES = {
  complet: { nom: 'Registre complet, 12 mois', prix: 39, jours: 365 },
  suivi: { nom: 'Renouvellement facultatif, 12 mois', prix: 19, jours: 365, inclut: ['complet'] }
};

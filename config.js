/* Réglages du site. Remplir editeur avant l'ouverture, puis : node tools/lancer.mjs https://domaine.fr */
window.CONFIG = {
  id: 'registre-personnel', marque: 'Registre du Personnel Express', url: '',
  lancement: false,
  editeur: { nom: '', statut: '', siret: '', adresse: '', email: '', telephone: '', directeur: '' },
  hebergeur: { nom: 'GitHub, Inc.', adresse: '88 Colin P Kelly Jr St, San Francisco, CA 94107, États-Unis' },
  offres: [
    { id: 'complet', nom: 'Registre complet, 12 mois', prix: 39, description: 'Tous les PDF sans filigrane, autant de fois que nécessaire pendant 12 mois, pour tous les établissements de votre entreprise. Paiement unique, sans renouvellement automatique.' },
    { id: 'suivi', nom: 'Renouvellement facultatif, 12 mois', prix: 19, description: '12 mois de plus pour éditer vos PDF sans filigrane. Paiement unique, sans renouvellement automatique.' }
  ]
};

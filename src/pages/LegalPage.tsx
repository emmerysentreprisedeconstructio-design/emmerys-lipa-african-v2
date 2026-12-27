type Kind = 'conditions' | 'confidentialite' | 'mentions';

interface Section {
  titre: string;
  texte: string[];
}

// ============================================================================
// À COMPLÉTER : remplace chaque texte entre crochets par tes vraies informations.
// Tu modifies uniquement ce bloc, les trois pages se mettent à jour toutes seules.
// ============================================================================
const INFO = {
  marque: 'LIPA AFRICAN',
  societe: '[À COMPLÉTER : nom légal de l’entreprise]',
  adresse: '[À COMPLÉTER : adresse complète]',
  pays: '[À COMPLÉTER : pays]',
  immatriculation: '[À COMPLÉTER : numéro d’immatriculation ou de registre du commerce]',
  responsable: '[À COMPLÉTER : nom du responsable de publication]',
  email: '[À COMPLÉTER : e-mail de contact]',
  telephone: '[À COMPLÉTER : numéro de téléphone]',
  prestataire: '[À COMPLÉTER : nom du prestataire de paiement, par exemple PawaPay]',
  frais: '[À COMPLÉTER : frais de service, par exemple un pourcentage par paiement reçu]',
  retraitMinimum: '[À COMPLÉTER : montant minimum de retrait]',
  delaiRetrait: '[À COMPLÉTER : délai de traitement des retraits, par exemple 48 heures ouvrées]',
  droitApplicable: '[À COMPLÉTER : pays dont le droit s’applique et tribunaux compétents]',
  miseAJour: '27 décembre 2026',
};

function getContent(kind: Kind): { titre: string; intro: string; sections: Section[] } {
  if (kind === 'conditions') {
    return {
      titre: 'Conditions d’utilisation',
      intro: `Ces conditions encadrent l’utilisation de ${INFO.marque}. En créant un compte ou en utilisant la plateforme, tu acceptes ces conditions. Si tu n’es pas d’accord, n’utilise pas le service.`,
      sections: [
        {
          titre: 'Objet',
          texte: [
            `${INFO.marque} est une plateforme qui permet à des artistes et créateurs de recevoir des paiements grâce à un lien de paiement personnel et à un QR code. Les paiements sont effectués par Mobile Money et par d’autres moyens proposés sur la plateforme.`,
            `${INFO.marque} n’est pas une banque. Les paiements sont traités par un prestataire de paiement partenaire (${INFO.prestataire}).`,
          ],
        },
        {
          titre: 'Définitions',
          texte: [
            `« Plateforme » désigne le site et les services ${INFO.marque}. « Artiste » désigne la personne qui crée un compte pour recevoir des paiements. « Payeur » désigne la personne qui envoie un paiement à un Artiste via un lien ou un QR code.`,
          ],
        },
        {
          titre: 'Création de compte',
          texte: [
            `Tu dois être majeur selon la loi de ton pays pour créer un compte. Les informations que tu donnes (nom, e-mail, téléphone, date de naissance, pays) doivent être exactes et à jour.`,
            `Tu es responsable de la confidentialité de ton mot de passe et de toutes les actions faites depuis ton compte. Préviens-nous immédiatement si tu penses que ton compte est utilisé par quelqu’un d’autre.`,
            `Nous pouvons te demander de vérifier ton identité (par exemple une pièce d’identité et un selfie) avant d’autoriser certaines opérations, notamment les retraits ou le changement du numéro de retrait.`,
          ],
        },
        {
          titre: 'Paiements reçus',
          texte: [
            `Chaque Artiste dispose d’un lien de paiement public. Un Payeur y saisit son nom, son pays, son numéro de paiement, l’opérateur, le montant et la devise, puis valide la demande sur son téléphone.`,
            `Un paiement n’est confirmé qu’une fois validé par l’opérateur du Payeur. Le montant reçu est ensuite ajouté au solde de l’Artiste, dans la devise du paiement.`,
          ],
        },
        {
          titre: 'Frais',
          texte: [
            `Frais de service : ${INFO.frais}. Les frais éventuels des opérateurs et du prestataire de paiement peuvent s’ajouter. Les frais applicables sont indiqués avant la confirmation lorsque c’est possible, et ils peuvent évoluer selon l’article « Modification des conditions ».`,
          ],
        },
        {
          titre: 'Solde et retraits',
          texte: [
            `Le solde de l’Artiste est conservé par devise. Pour retirer ton argent, tu envoies une demande de retrait depuis ton compte, avec un nom et un numéro de retrait. Le montant minimum de retrait est de ${INFO.retraitMinimum}.`,
            `Les demandes de retrait sont examinées par notre équipe et traitées dans un délai indicatif de ${INFO.delaiRetrait}. Ce délai peut être plus long en cas de vérification supplémentaire ou de problème chez un opérateur.`,
            `Tu es responsable de l’exactitude du numéro de retrait que tu indiques. Le numéro doit t’appartenir. Un envoi vers un numéro erroné que tu as toi-même saisi ne peut pas toujours être récupéré.`,
          ],
        },
        {
          titre: 'Remboursements et litiges',
          texte: [
            `Un paiement confirmé est en principe définitif. Les litiges entre un Payeur et un Artiste (service non rendu, erreur de montant, etc.) doivent d’abord être réglés entre eux.`,
            `Si tu penses qu’un paiement est frauduleux ou erroné, écris-nous rapidement à ${INFO.email} avec les détails (date, montant, numéro, référence). Nous examinerons la demande avec le prestataire de paiement, sans garantie de remboursement.`,
          ],
        },
        {
          titre: 'Utilisations interdites',
          texte: [
            `Il est interdit d’utiliser la Plateforme pour :`,
            `• toute activité illégale, la fraude, l’escroquerie ou le blanchiment d’argent ;`,
            `• vendre ou promouvoir des produits ou services interdits par la loi ;`,
            `• usurper l’identité d’une autre personne ou fournir de fausses informations ;`,
            `• collecter des paiements sans l’accord des payeurs, ou tromper les payeurs sur l’usage des fonds ;`,
            `• perturber le service, tenter d’accéder à des données qui ne te concernent pas ou contourner les mesures de sécurité.`,
          ],
        },
        {
          titre: 'Suspension et blocage de compte',
          texte: [
            `Nous pouvons suspendre ou bloquer un compte, avec ou sans préavis, en cas de non-respect de ces conditions, de soupçon de fraude, de demande d’une autorité ou de risque pour les autres utilisateurs.`,
            `Un blocage empêche de recevoir de nouveaux paiements et de demander des retraits. Le solde et l’historique des opérations sont conservés. Le motif du blocage est enregistré. Tu peux nous écrire à ${INFO.email} pour demander un réexamen.`,
            `Les fonds peuvent être retenus le temps d’une vérification et remis selon la loi applicable, une fois la situation éclaircie.`,
          ],
        },
        {
          titre: 'Disponibilité du service et responsabilité',
          texte: [
            `Nous faisons de notre mieux pour que la Plateforme fonctionne en continu, mais nous ne garantissons pas l’absence d’interruption, de retard ou d’erreur, notamment lorsque ceux-ci viennent des opérateurs de téléphonie, des réseaux ou du prestataire de paiement.`,
            `Dans la limite permise par la loi, ${INFO.marque} n’est pas responsable des pertes indirectes ni des dommages causés par un événement hors de son contrôle. Rien dans ces conditions ne limite une responsabilité qui ne peut pas être limitée par la loi.`,
          ],
        },
        {
          titre: 'Propriété intellectuelle',
          texte: [
            `Le nom ${INFO.marque}, le logo, le design et le code de la Plateforme sont protégés. Tu ne peux pas les copier ni les utiliser sans notre accord écrit. Tu gardes la propriété des contenus que tu publies (nom, photo, description), et tu nous autorises à les afficher pour faire fonctionner le service.`,
          ],
        },
        {
          titre: 'Modification des conditions',
          texte: [
            `Nous pouvons modifier ces conditions. La date de dernière mise à jour est indiquée en haut de la page. En cas de changement important, nous t’en informerons par un message sur la Plateforme ou par e-mail. Continuer à utiliser le service après la modification vaut acceptation.`,
          ],
        },
        {
          titre: 'Droit applicable',
          texte: [`Ces conditions sont régies par : ${INFO.droitApplicable}.`],
        },
        {
          titre: 'Contact',
          texte: [`Pour toute question : ${INFO.email}. Tu peux aussi utiliser la page Support de la Plateforme.`],
        },
      ],
    };
  }

  if (kind === 'confidentialite') {
    return {
      titre: 'Politique de confidentialité',
      intro: `Cette page explique quelles données personnelles ${INFO.marque} collecte, pourquoi, avec qui elles sont partagées et quels sont tes droits.`,
      sections: [
        {
          titre: 'Qui est responsable de tes données',
          texte: [
            `Le responsable du traitement est ${INFO.societe}, ${INFO.adresse}, ${INFO.pays}. Contact : ${INFO.email}.`,
          ],
        },
        {
          titre: 'Données que nous collectons',
          texte: [
            `Données de compte : nom complet, nom d’utilisateur, adresse e-mail, numéro de téléphone, date de naissance, genre, pays, photo de profil et description (facultatives).`,
            `Données de paiement : nom, pays et numéro de téléphone du payeur, opérateur, montant, devise, statut et référence de la transaction ; numéro et nom de retrait de l’artiste.`,
            `Données de vérification d’identité (si demandées) : photo de la pièce d’identité (recto et verso), selfie avec la pièce, nouveau numéro de retrait demandé.`,
            `Données d’usage : nombre de vues et de clics sur ton lien de paiement, devise choisie, informations techniques de base nécessaires au fonctionnement du site.`,
            `Nous ne collectons pas ton code secret Mobile Money. La validation du paiement se fait directement sur ton téléphone, chez ton opérateur.`,
          ],
        },
        {
          titre: 'Pourquoi nous utilisons ces données',
          texte: [
            `• créer et gérer ton compte, et te connecter de façon sécurisée ;`,
            `• traiter les paiements, calculer ton solde et traiter tes retraits ;`,
            `• vérifier ton identité et prévenir la fraude, le blanchiment d’argent et les abus ;`,
            `• te contacter (confirmation d’inscription, messages importants, support) ;`,
            `• améliorer le service et respecter nos obligations légales.`,
          ],
        },
        {
          titre: 'Avec qui nous partageons les données',
          texte: [
            `Nous ne vendons pas tes données. Nous les partageons seulement avec les prestataires nécessaires au service :`,
            `• notre prestataire de paiement (${INFO.prestataire}) et les opérateurs Mobile Money, pour exécuter les paiements ;`,
            `• nos prestataires techniques : hébergement du site (Vercel), base de données et authentification (Supabase), service d’envoi d’e-mails ;`,
            `• les autorités, lorsque la loi nous l’impose.`,
            `Ton nom d’utilisateur, ta photo et ta description sont visibles sur ta page de paiement publique.`,
          ],
        },
        {
          titre: 'Transferts internationaux',
          texte: [
            `Certains prestataires peuvent stocker ou traiter des données hors de ton pays. Nous choisissons des prestataires qui appliquent des mesures de sécurité adaptées.`,
          ],
        },
        {
          titre: 'Durée de conservation',
          texte: [
            `Nous conservons les données de compte tant que ton compte est actif. Les données financières et de vérification d’identité sont conservées pendant la durée exigée par la loi et pour prévenir la fraude, puis supprimées ou anonymisées. Tu peux demander la suppression de ton compte, sous réserve de ces obligations.`,
          ],
        },
        {
          titre: 'Sécurité',
          texte: [
            `Nous utilisons des mesures techniques et organisationnelles pour protéger tes données : connexions chiffrées, règles d’accès limitant la lecture de chaque donnée à son propriétaire et aux administrateurs autorisés, et accès restreint aux documents d’identité. Aucun système n’est totalement infaillible, mais nous améliorons ces protections en continu.`,
          ],
        },
        {
          titre: 'Tes droits',
          texte: [
            `Selon la loi applicable, tu peux demander l’accès à tes données, leur correction, leur suppression, la limitation ou l’opposition à certains traitements, et récupérer tes données. Pour exercer ces droits, écris à ${INFO.email}. Nous pourrons te demander de prouver ton identité avant de répondre.`,
          ],
        },
        {
          titre: 'Stockage local et cookies',
          texte: [
            `Le site utilise le stockage de ton navigateur pour te garder connecté et mémoriser ta devise préférée. Ces éléments sont nécessaires au fonctionnement et ne servent pas à la publicité.`,
          ],
        },
        {
          titre: 'Mineurs',
          texte: [
            `Le service s’adresse aux personnes majeures selon la loi de leur pays. Si tu penses qu’un mineur a créé un compte, contacte-nous pour que nous le supprimions.`,
          ],
        },
        {
          titre: 'Modifications',
          texte: [
            `Nous pouvons mettre à jour cette politique. La date de dernière mise à jour figure en haut de la page. En cas de changement important, nous te préviendrons.`,
          ],
        },
        {
          titre: 'Contact',
          texte: [`Pour toute question sur tes données : ${INFO.email}.`],
        },
      ],
    };
  }

  return {
    titre: 'Mentions légales',
    intro: `Informations légales sur le site ${INFO.marque}.`,
    sections: [
      {
        titre: 'Éditeur du site',
        texte: [
          `Nom : ${INFO.societe}`,
          `Adresse : ${INFO.adresse}, ${INFO.pays}`,
          `Immatriculation : ${INFO.immatriculation}`,
          `Responsable de publication : ${INFO.responsable}`,
        ],
      },
      {
        titre: 'Contact',
        texte: [`E-mail : ${INFO.email}`, `Téléphone : ${INFO.telephone}`, `Tu peux aussi utiliser la page Support du site.`],
      },
      {
        titre: 'Hébergement et services techniques',
        texte: [
          `Site hébergé par Vercel Inc. (États-Unis). Base de données et authentification fournies par Supabase. Paiements traités par ${INFO.prestataire}.`,
        ],
      },
      {
        titre: 'Propriété intellectuelle',
        texte: [
          `L’ensemble du site (textes, logo, design, code) est protégé. Toute reproduction sans autorisation écrite est interdite.`,
        ],
      },
      {
        titre: 'Signalement',
        texte: [
          `Pour signaler un contenu, un lien de paiement suspect ou un abus, écris à ${INFO.email} en indiquant l’adresse de la page concernée.`,
        ],
      },
      {
        titre: 'Droit applicable',
        texte: [`${INFO.droitApplicable}.`],
      },
    ],
  };
}

export default function LegalPage({ kind }: { kind: Kind }) {
  const page = getContent(kind);

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#0B0B0B]">
      <header className="border-b-4 border-[#FFC800] bg-[#0B0B0B]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <p className="text-xl font-black tracking-wide text-[#FFC800]">{INFO.marque}</p>
          <a href="/" className="rounded-lg px-3 py-2 text-sm font-bold text-white hover:bg-white/10">
            ← Retour
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{page.titre}</h1>
        <p className="mt-2 text-sm text-gray-600">Dernière mise à jour : {INFO.miseAJour}</p>
        <p className="mt-5 leading-relaxed text-[#0B0B0B]/85">{page.intro}</p>

        {page.sections.map((section, index) => (
          <section key={section.titre} className="mt-8">
            <h2 className="text-xl font-extrabold">
              {index + 1}. {section.titre}
            </h2>
            {section.texte.map((paragraph, i) => (
              <p key={i} className="mt-3 leading-relaxed text-[#0B0B0B]/85">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </main>

      <footer className="border-t border-black/10 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-5 gap-y-2 px-4 py-5 text-sm font-semibold">
          <a href="/conditions" className="underline">Conditions d’utilisation</a>
          <a href="/confidentialite" className="underline">Confidentialité</a>
          <a href="/mentions-legales" className="underline">Mentions légales</a>
          <a href="/support" className="underline">Support</a>
        </div>
      </footer>
    </div>
  );
}

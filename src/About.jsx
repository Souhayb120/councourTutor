// "À propos" page. Edit AUTHOR to change what is shown; empty fields are hidden.
const AUTHOR = {
  name: 'Souhayb Hadi',
  role: 'Développeur web full stack',
  contact: '', // e.g. an e-mail or a LinkedIn / GitHub link, shown only if filled in
};

export function About({ back, stats }) {
  const initials = AUTHOR.name.split(' ').map(w => w[0]).join('').slice(0, 2);
  return <article className="band lesson about">
    <button className="back" onClick={back}>← Retour</button>
    <div className="who">
      <span className="avatar" aria-hidden="true">{initials}</span>
      <div><h1>{AUTHOR.name}</h1><p className="lead">{AUTHOR.role}</p></div>
    </div>

    <h2>Pourquoi PrépaConcours ?</h2>
    <p>Je suis développeur web full stack. J'ai créé PrépaConcours pour aider les candidats au concours de
      <b> technicien 3ème grade, spécialité développement informatique</b>, à se préparer avec un seul outil, gratuit et clair :
      apprendre, s'entraîner et se tester jusqu'au jour du concours.</p>

    <h2>Ce que tu trouves dans l'application</h2>
    <ul>
      <li><b>{stats.questions} QCM</b> dans {stats.subjects} matières, avec une correction expliquée et le cours lié</li>
      <li>Un <b>parcours guidé en 7 phases</b>, du plus facile au plus difficile</li>
      <li>La <b>Session du jour</b> et la <b>révision espacée</b> de tes erreurs</li>
      <li>Des <b>examens blancs</b>, une <b>épreuve écrite</b> avec corrigés et des <b>exercices de calcul</b> illimités</li>
      <li><b>{stats.lessons} cours courts</b> avec des outils interactifs</li>
    </ul>

    <h2>Tes données</h2>
    <p>L'application n'a pas de serveur ni de compte : ta progression est enregistrée <b>uniquement dans ton navigateur</b>,
      sur cet appareil. Elle fonctionne aussi hors ligne et peut s'installer sur ton téléphone.</p>

    <h2>Une erreur dans une question ?</h2>
    <p>Les questions viennent d'anciens concours et de thèmes récents. Si tu trouves une erreur, signale-la
      {AUTHOR.contact ? <> : <b>{AUTHOR.contact}</b>.</> : ' en indiquant la matière et le texte de la question.'}
      Vérifie toujours l'avis officiel de ton concours sur <b>emploi-public.ma</b> (épreuves, durée, barème).</p>

    <p className="verdict">Bon courage pour ton concours !</p>
  </article>;
}

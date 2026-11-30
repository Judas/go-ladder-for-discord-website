import { Link } from 'react-router-dom';

/* Any path no route claims. Before this the shell rendered with an empty main and no word of explanation. */
export default function NotFound() {
    return (
        <div className={'Container NotFound'}>
            <h2 className={'PageTitle'}>Page introuvable</h2>
            <p className={'NotFound__Text'}>Cette adresse ne mène nulle part. Le lien est peut-être ancien, ou mal recopié.</p>
            <Link to={'/'} className={'Button'}>Retour aux parties</Link>
        </div>
    );
}

import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, deleteDoc, getDocs as getSubDocs } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../contexts/AuthContext';
import CreateGame from './CreateGame';
import GameControl from './GameControl';
import { TrashFill } from 'react-bootstrap-icons';
import './Host.css';

// Luontipäivä ilman kellonaikaa; puuttuva päivämäärä lajitellaan viimeiseksi
const createdDay = (game) => new Date(game.createdAt).setHours(0, 0, 0, 0) || 0;

// Uusin päivä ensin, saman päivän pelit nimen mukaan
const compareGames = (a, b) =>
  createdDay(b) - createdDay(a) ||
  (a.name || '').localeCompare(b.name || '', 'fi', { numeric: true });

const isFinished = (game) => game.status === 'finished';

const GAME_FILTERS = [
  { id: 'current', label: 'Nykyiset', matches: (game) => !isFinished(game), emptyText: 'Ei nykyisiä pelejä' },
  { id: 'finished', label: 'Päättyneet', matches: isFinished, emptyText: 'Ei päättyneitä pelejä' },
  { id: 'all', label: 'Kaikki', matches: () => true }
];

const HostDashboard = () => {
  const { currentUser } = useAuth();
  const [games, setGames] = useState([]);
  const [selectedGame, setSelectedGame] = useState(null);
  const [showCreateGame, setShowCreateGame] = useState(false);
  const [filterId, setFilterId] = useState('current');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadGames();
  }, [currentUser]);

  const loadGames = async () => {
    try {
      const q = query(
        collection(db, 'games'),
        where('hostId', '==', currentUser.uid)
      );
      const gamesSnapshot = await getDocs(q);
      const gamesData = gamesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setGames(gamesData.sort(compareGames));
      setLoading(false);
    } catch (error) {
      console.error('Error loading games:', error);
      setLoading(false);
    }
  };

  const handleGameCreated = (gameId) => {
    setShowCreateGame(false);
    setFilterId('current');
    setSelectedGame(gameId);
    loadGames();
  };

  const handleDeleteGame = async (gameId, gameName) => {
    if (!window.confirm(`Haluatko varmasti poistaa pelin "${gameName}"?\n\nTämä poistaa pelin ja kaikki siihen liittyvät ruudukot pysyvästi.`)) {
      return;
    }

    try {
      // Delete all cards in the game's subcollection
      const cardsRef = collection(db, 'games', gameId, 'cards');
      const cardsSnapshot = await getSubDocs(cardsRef);

      const deletePromises = cardsSnapshot.docs.map(cardDoc =>
        deleteDoc(doc(db, 'games', gameId, 'cards', cardDoc.id))
      );

      await Promise.all(deletePromises);

      // Delete the game document
      await deleteDoc(doc(db, 'games', gameId));

      // Reload games list
      await loadGames();

      alert('Peli poistettu onnistuneesti');
    } catch (error) {
      console.error('Error deleting game:', error);
      alert('Pelin poistaminen epäonnistui: ' + error.message);
    }
  };

  if (selectedGame) {
    return (
      <div className="host-dashboard">
        <button
          className="back-btn"
          onClick={() => {
            setSelectedGame(null);
            loadGames(); // Reload games to get updated status
          }}
        >
          ← Takaisin peleihin
        </button>
        <GameControl gameId={selectedGame} />
      </div>
    );
  }

  if (showCreateGame) {
    return (
      <div className="host-dashboard">
        <button
          className="back-btn"
          onClick={() => setShowCreateGame(false)}
        >
          ← Takaisin
        </button>
        <CreateGame onGameCreated={handleGameCreated} />
      </div>
    );
  }

  const activeFilter = GAME_FILTERS.find(filter => filter.id === filterId);
  const visibleGames = games.filter(activeFilter.matches);

  return (
    <div className="host-dashboard">
      <div className="dashboard-header">
        <h1>Pelien hallinta</h1>
        <button
          className="btn btn-primary"
          onClick={() => setShowCreateGame(true)}
        >
          + Luo uusi peli
        </button>
      </div>

      {!loading && games.length > 0 && (
        <div className="d-flex flex-wrap gap-2 mb-4" role="group" aria-label="Suodata pelejä">
          {GAME_FILTERS.map(filter => (
            <button
              key={filter.id}
              type="button"
              className={`btn ${filter.id === filterId ? 'btn-primary' : 'btn-outline-primary'}`}
              aria-pressed={filter.id === filterId}
              onClick={() => setFilterId(filter.id)}
            >
              {filter.label} ({games.filter(filter.matches).length})
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="loading">Ladataan pelejä...</div>
      ) : (
        <div className="games-grid">
          {visibleGames.map(game => (
            <div key={game.id} className="game-card">
              <div className="game-card-header">
                <h3>{game.name}</h3>
                <span className={`status-badge status-${game.status}`}>
                  {game.status === 'waiting' ? 'Odottaa' :
                   game.status === 'active' ? 'Käynnissä' :
                   'Päättynyt'}
                </span>
              </div>
              <div className="game-card-body">
                <p>Arvottuja palloja: {game.calledBalls?.length || 0} / 75</p>
                <p>Ruudukoita: {game.maxCards}</p>
                <p>Luotu: {new Date(game.createdAt).toLocaleDateString('fi-FI')}</p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => setSelectedGame(game.id)}
                  style={{ flex: 1 }}
                >
                  Avaa peli
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => handleDeleteGame(game.id, game.name)}
                  title="Poista peli"
                  style={{ padding: '0.5rem 1rem' }}
                >
                  <TrashFill size={16} />
                </button>
              </div>
            </div>
          ))}

          {games.length > 0 && visibleGames.length === 0 && (
            <div className="no-games">
              <p>{activeFilter.emptyText}</p>
            </div>
          )}

          {games.length === 0 && (
            <div className="no-games">
              <p>Ei vielä luotuja pelejä</p>
              <button
                className="btn btn-primary"
                onClick={() => setShowCreateGame(true)}
              >
                Luo ensimmäinen peli
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HostDashboard;

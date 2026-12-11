// The genre cards' pixel art (tools/genre-sprites.py), baked into the app: a card shows it instead of
// covers, so the rail loads no images. One illustration for each genre of javierhelicon.com's sidebar.

import action from '../assets/genres/genre-action.png';
import adventure from '../assets/genres/genre-adventure.png';
import fighting from '../assets/genres/genre-fighting.png';
import music from '../assets/genres/genre-music.png';
import puzzle from '../assets/genres/genre-puzzle.png';
import racing from '../assets/genres/genre-racing.png';
import rpg from '../assets/genres/genre-rpg.png';
import shooter from '../assets/genres/genre-shooter.png';
import simulation from '../assets/genres/genre-simulation.png';
import sport from '../assets/genres/genre-sport.png';
import strategy from '../assets/genres/genre-strategy.png';

  // By the genre names of state/javierhelicon.js GENRES.
  var GENRE_ART = {
    Action: action,
    Adventure: adventure,
    Fighting: fighting,
    Music: music,
    Puzzle: puzzle,
    Racing: racing,
    RPG: rpg,
    Shooter: shooter,
    Simulation: simulation,
    Sports: sport,
    Strategy: strategy
  };

export { GENRE_ART };

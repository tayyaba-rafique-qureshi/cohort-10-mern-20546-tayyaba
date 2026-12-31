import { EventEmitter } from 'node:events';
import { createUserRepository } from './repositories/userRepository.js';
import { createNoteRepository } from './repositories/noteRepository.js';
import { createShareRepository } from './repositories/shareRepository.js';
import { createAuthService } from './services/authService.js';
import { createNoteService } from './services/noteService.js';
import { createShareService } from './services/shareService.js';
import { createUserService } from './services/userService.js';

/** Composition root: wires repositories -> services with their dependencies. */
export const buildContainer = ({ db, logger, jwt }) => {
  const events = new EventEmitter();
  const userRepository = createUserRepository({ db });
  const noteRepository = createNoteRepository({ db });
  const shareRepository = createShareRepository({ db });
  return {
    events,
    services: {
      authService: createAuthService({ userRepository, logger, jwtSecret: jwt.secret, jwtExpiresIn: jwt.expiresIn }),
      noteService: createNoteService({ noteRepository, logger, events }),
      shareService: createShareService({ shareRepository, noteRepository, logger }),
      userService: createUserService({ userRepository, noteRepository, logger }),
    },
  };
};

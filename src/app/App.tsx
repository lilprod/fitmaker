import { Route, Routes } from 'react-router';
import { Accueil } from './Accueil';

export function App() {
  return (
    <Routes>
      <Route path="*" element={<Accueil />} />
    </Routes>
  );
}

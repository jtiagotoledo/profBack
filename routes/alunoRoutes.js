import express from 'express';
import {
    criarAluno, listarAlunosPorClasse, registrarFrequencia,
    atualizarAluno, deletarAluno, lancarNota, lancarNotasEmLote,
    importarAlunosLote, exportarNotasPdf,
    adicionarAnotacao, removerAnotacao
} from '../controllers/alunoController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/', criarAluno);
router.post('/notas-em-lote', lancarNotasEmLote);
router.get('/classe/:classeId', listarAlunosPorClasse);
router.get('/exportar/notas', exportarNotasPdf);
router.post('/importar-lote', importarAlunosLote);
router.patch('/:id/nota', lancarNota);
router.patch('/:id/frequencia', registrarFrequencia);
router.post('/:id/anotacoes', adicionarAnotacao);
router.delete('/:id/anotacoes/:anotacaoId', removerAnotacao);

router.route('/:id')
    .patch(atualizarAluno)
    .delete(deletarAluno);

export default router;
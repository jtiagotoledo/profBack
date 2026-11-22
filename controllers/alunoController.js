import Aluno from '../models/AlunoModel.js';
import Classe from '../models/ClasseModel.js';

export const criarAluno = async (req, res) => {
    try {
        const { nome, numeroChamada, classeId, ativo } = req.body;
        const userId = req.user.id;

        const totalAlunosNaClasse = await Aluno.countDocuments({ 
            classe: classeId, 
            professor: userId 
        });

        if (!req.user.isPremium && totalAlunosNaClasse >= 10) {
            return res.status(403).json({ 
                status: 'falha', 
                message: 'Limite de 10 alunos por turma atingido na versão gratuita.' 
            });
        }

        const novoAluno = await Aluno.create({
            nome,
            numeroChamada,
            classe: classeId,
            professor: req.user.id,
            ativo: ativo !== undefined ? ativo : true
        });

        res.status(201).json({ status: 'sucesso', data: novoAluno });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({
                status: 'falha',
                message: 'Este número de chamada já existe nesta classe.'
            });
        }
        res.status(400).json({ status: 'falha', message: error.message });
    }
};

export const listarAlunosPorClasse = async (req, res) => {
    try {
        const alunos = await Aluno.find({
            classe: req.params.classeId,
            professor: req.user.id
        })
            .populate({ path: 'classe', select: 'diasLetivos' })
            .sort('numeroChamada');

        res.status(200).json({ status: 'sucesso', resultados: alunos.length, data: alunos });
    } catch (error) {
        res.status(400).json({ status: 'falha', message: error.message });
    }
};

export const lancarNota = async (req, res) => {
    try {
        const { valor, data } = req.body;
        const alunoId = req.params.id;

        let aluno = await Aluno.findOneAndUpdate(
            {
                _id: alunoId,
                professor: req.user.id,
                "notas.data": data
            },
            {
                $set: { "notas.$.valor": valor }
            },
            { new: true, runValidators: true }
        );

        if (!aluno) {
            aluno = await Aluno.findOneAndUpdate(
                { _id: alunoId, professor: req.user.id },
                {
                    $push: { notas: { valor, data } }
                },
                { new: true, runValidators: true }
            );
        }

        if (!aluno) return res.status(404).json({
            status: 'falha',
            message: 'Aluno não encontrado.'
        });

        res.status(200).json({ status: 'sucesso', data: aluno });
    } catch (error) {
        res.status(400).json({ status: 'falha', message: error.message });
    }
};

export const lancarNotasEmLote = async (req, res) => {
    try {
        const { data, notas } = req.body;

        if (!notas || !Array.isArray(notas)) {
            return res.status(400).json({ status: 'falha', message: 'Dados de notas inválidos.' });
        }

        const operacoes = notas.flatMap(item => [
            {
                updateOne: {
                    filter: {
                        _id: item.alunoId,
                        professor: req.user.id,
                        "notas.data": data
                    },
                    update: {
                        $set: { "notas.$.valor": item.valor }
                    }
                }
            },
            {
                updateOne: {
                    filter: {
                        _id: item.alunoId,
                        professor: req.user.id,
                        "notas.data": { $ne: data }
                    },
                    update: {
                        $push: { notas: { valor: item.valor, data } }
                    }
                }
            }
        ]);

        await Aluno.bulkWrite(operacoes);

        res.status(200).json({
            status: 'sucesso',
            message: `Notas processadas com sucesso para a data ${data}.`
        });

    } catch (error) {
        res.status(400).json({ status: 'falha', message: error.message });
    }
};

export const registrarFrequencia = async (req, res) => {
    try {
        const { data, presente, conteudo } = req.body;
        const alunoId = req.params.id;

        let aluno = await Aluno.findOneAndUpdate(
            { _id: alunoId, professor: req.user.id, "frequencias.data": data },
            { $set: { "frequencias.$.presente": presente } },
            { new: true, runValidators: true }
        );

        if (!aluno) {
            aluno = await Aluno.findOneAndUpdate(
                { _id: alunoId, professor: req.user.id },
                { $push: { frequencias: { data, presente } } },
                { new: true, runValidators: true }
            );
        }

        if (!aluno) return res.status(404).json({ message: 'Aluno não encontrado.' });

        const classeAtualizada = await Classe.findOneAndUpdate(
            { _id: aluno.classe, "diasLetivos.data": data },
            { $set: { "diasLetivos.$.conteudo": conteudo || "" } },
            { new: true, runValidators: true }
        );

        if (!classeAtualizada) {
            await Classe.findByIdAndUpdate(aluno.classe, {
                $addToSet: {
                    diasLetivos: { data: data, conteudo: conteudo || "" }
                }
            });
        }

        const alunoPopulado = await Aluno.findById(aluno._id).populate('classe', 'diasLetivos');

        res.status(200).json({ status: 'sucesso', data: alunoPopulado });
    } catch (error) {
        res.status(400).json({ status: 'falha', message: error.message });
    }
};

export const atualizarAluno = async (req, res) => {
    try {
        const { nome, numeroChamada, ativo } = req.body;

        const aluno = await Aluno.findOneAndUpdate(
            { _id: req.params.id, professor: req.user.id },
            { nome, numeroChamada, ativo },
            { new: true, runValidators: true }
        );

        if (!aluno) return res.status(404).json({ status: 'falha', message: 'Aluno não encontrado.' });

        res.status(200).json({ status: 'sucesso', data: aluno });
    } catch (error) {
        res.status(400).json({ status: 'falha', message: error.message });
    }
};

export const deletarAluno = async (req, res) => {
    try {
        const aluno = await Aluno.findOneAndDelete({ _id: req.params.id, professor: req.user.id });

        if (!aluno) return res.status(404).json({ status: 'falha', message: 'Aluno não encontrado.' });

        res.status(204).json({ status: 'sucesso', data: null });
    } catch (error) {
        res.status(400).json({ status: 'falha', message: error.message });
    }
};

export const importarAlunosLote = async (req, res) => {
    try {
        if (!req.user.isPremium) {
            return res.status(403).json({
                status: 'falha',
                message: 'A importação em lote via Excel é exclusiva para usuários Premium.'
            });
        }

        const { classeId, alunos } = req.body;

        if (!classeId || !alunos || !Array.isArray(alunos) || alunos.length === 0) {
            return res.status(400).json({ 
                status: 'falha',
                message: "Dados inválidos. A turma ou a lista de alunos está ausente." 
            });
        }

        const alunosParaInserir = alunos.map(aluno => ({
            nome: aluno.nome,
            numeroChamada: Number(aluno.numero),
            classe: classeId,
            professor: req.user.id 
        }));

        const alunosSalvos = await Aluno.insertMany(alunosParaInserir);

        res.status(201).json({
            status: 'sucesso',
            message: `${alunosSalvos.length} alunos foram importados com sucesso!`,
            data: alunosSalvos
        });

    } catch (error) {
        console.error("Erro na importação em lote:", error);

        const isDuplicateError = 
            error.code === 11000 || 
            error.message.includes('E11000') || 
            (error.writeErrors && error.writeErrors.some(e => e.code === 11000));

        if (isDuplicateError) {
            return res.status(400).json({
                status: 'falha',
                message: "Conflito de Número: Um ou mais alunos na sua planilha possuem um número de chamada que já está cadastrado nesta turma."
            });
        }

        res.status(500).json({ 
            status: 'falha', 
            message: "Erro interno do servidor ao tentar salvar a lista de alunos.", 
            error: error.message 
        });
    }
};

export const exportarNotasPdf = async (req, res) => {
    try {
        if (!req.user.isPremium) {
            return res.status(403).json({ status: 'falha', message: 'A exportação de PDF é exclusiva para usuários Premium.' });
        }

        const { tipo, id, dataInicio, dataFim } = req.query; 

        let filtroAlunos = { professor: req.user.id };

        if (tipo === 'classe') {
            filtroAlunos.classe = id;
        } else if (tipo === 'ano') {
            const classesDoAno = await Classe.find({ anoLetivo: id, professor: req.user.id }).select('_id');
            const classesIds = classesDoAno.map(c => c._id);
            filtroAlunos.classe = { $in: classesIds };
        } else {
            return res.status(400).json({ status: 'falha', message: 'Filtro inválido.' });
        }

        let alunos = await Aluno.find(filtroAlunos)
            .populate('classe', 'nome diasProvas')
            .sort('numeroChamada');

        const start = dataInicio ? new Date(dataInicio) : null;
        const end = dataFim ? new Date(dataFim) : null;

        alunos = alunos.map(aluno => {
            const alunoObj = aluno.toObject();
            const diasProvas = alunoObj.classe?.diasProvas || [];

            let notasProcessadas = alunoObj.notas || [];

            if (start && end) {
                notasProcessadas = notasProcessadas.filter(nota => {
                    const dataDaNota = new Date(nota.data);
                    return dataDaNota >= start && dataDaNota <= end;
                });
            }

            notasProcessadas = notasProcessadas.map(nota => {
                const provaReferente = diasProvas.find(dp => dp.data === nota.data);
                
                return {
                    ...nota,
                    titulo: provaReferente && provaReferente.titulo ? provaReferente.titulo : 'Atividade'
                };
            });
            
            alunoObj.notas = notasProcessadas;
            
            delete alunoObj.classe.diasProvas; 

            return alunoObj;
        });

        res.status(200).json({ status: 'sucesso', data: alunos });
    } catch (error) {
        res.status(400).json({ status: 'falha', message: error.message });
    }
};

export const adicionarAnotacao = async (req, res) => {
    try {
        const { data, texto } = req.body;

        if (!data || !texto || !texto.trim()) {
            return res.status(400).json({
                status: 'falha',
                message: 'A data e o texto da anotação são obrigatórios.'
            });
        }

        const aluno = await Aluno.findOneAndUpdate(
            { _id: req.params.id, professor: req.user.id },
            { $push: { anotacoes: { data, texto: texto.trim() } } },
            { new: true, runValidators: true }
        );

        if (!aluno) {
            return res.status(404).json({ status: 'falha', message: 'Aluno não encontrado.' });
        }

        res.status(200).json({ status: 'sucesso', data: aluno });
    } catch (error) {
        res.status(400).json({ status: 'falha', message: error.message });
    }
};

export const removerAnotacao = async (req, res) => {
    try {
        const { id, anotacaoId } = req.params;

        const aluno = await Aluno.findOneAndUpdate(
            { _id: id, professor: req.user.id },
            { $pull: { anotacoes: { _id: anotacaoId } } },
            { new: true }
        );

        if (!aluno) {
            return res.status(404).json({ status: 'falha', message: 'Aluno não encontrado.' });
        }

        res.status(200).json({ status: 'sucesso', data: aluno });
    } catch (error) {
        res.status(400).json({ status: 'falha', message: error.message });
    }
};
import { useState } from 'react';
import { exportPDF } from '../utils/pdfExport';
export default function Relatorios() {
  const [tipoRelatorio, setTipoRelatorio] = useState('vendas');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const mesAtual = (() => {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  })();
  const [mesNotas, setMesNotas] = useState(mesAtual);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const formatCurrency = (valor) => `R$ ${(Number(valor) || 0).toFixed(2)}`;
  const intervaloDoMes = (mesAno) => {
    const [ano, mes] = mesAno.split('-').map(Number);
    const inicioMes = `${mesAno}-01`;
    const ultimoDia = new Date(ano, mes, 0).getDate();
    const fimMes = `${mesAno}-${String(ultimoDia).padStart(2, '0')}`;
    return {
      inicio: inicioMes,
      fim: fimMes,
    };
  };
  const gerarRelatorio = async () => {
    setLoading(true);
    try {
      let resultado;
      if (tipoRelatorio === 'vendas') {
        const params = new URLSearchParams();
        if (dataInicio) {
          params.append('inicio', dataInicio);
        }
        if (dataFim) {
          params.append('fim', dataFim);
        }
        resultado = await window.api.get(`/api/relatorios/vendas?${params}`);
      } else if (tipoRelatorio === 'vendas-canceladas') {
        const params = new URLSearchParams({
          status: 'cancelada',
        });
        if (dataInicio) {
          params.append('inicio', dataInicio);
        }
        if (dataFim) {
          params.append('fim', dataFim);
        }
        resultado = await window.api.get(`/api/relatorios/vendas?${params}`);
      } else if (tipoRelatorio === 'mais-vendidos') {
        const params = new URLSearchParams({
          tipo: 'mais-vendidos',
        });
        if (dataInicio) {
          params.append('inicio', dataInicio);
        }
        if (dataFim) {
          params.append('fim', dataFim);
        }
        resultado = await window.api.get(`/api/relatorios/produtos?${params}`);
      } else if (tipoRelatorio === 'estoque-valor')
        resultado = await window.api.get('/api/relatorios/produtos?tipo=estoque-valor');
      else if (tipoRelatorio === 'por-vendedor') {
        const params = new URLSearchParams({
          tipo: 'por-vendedor',
        });
        if (dataInicio) {
          params.append('inicio', dataInicio);
        }
        if (dataFim) {
          params.append('fim', dataFim);
        }
        resultado = await window.api.get(`/api/relatorios/produtos?${params}`);
      } else if (tipoRelatorio === 'comissoes') {
        const params = new URLSearchParams();
        if (dataInicio) {
          params.append('data_inicio', dataInicio);
        }
        if (dataFim) {
          params.append('data_fim', dataFim);
        }
        resultado = await window.api.get(`/api/relatorios/comissoes?${params}`);
      } else if (tipoRelatorio === 'margem-lucro') {
        const params = new URLSearchParams();
        if (dataInicio) {
          params.append('data_inicio', dataInicio);
        }
        if (dataFim) {
          params.append('data_fim', dataFim);
        }
        resultado = await window.api.get(`/api/relatorios/margem-lucro?${params}`);
      } else if (tipoRelatorio === 'ranking-clientes') {
        const params = new URLSearchParams();
        if (dataInicio) {
          params.append('data_inicio', dataInicio);
        }
        if (dataFim) {
          params.append('data_fim', dataFim);
        }
        resultado = await window.api.get(`/api/relatorios/ranking-clientes?${params}`);
      } else if (tipoRelatorio === 'giro-estoque')
        resultado = await window.api.get('/api/relatorios/giro-estoque?dias=30');
      else if (tipoRelatorio === 'comparativo-mensal')
        resultado = await window.api.get('/api/relatorios/comparativo-mensal');
      else if (tipoRelatorio === 'notas-fiscais') {
        const { inicio, fim } = intervaloDoMes(mesNotas);
        const params = new URLSearchParams({
          inicio,
          fim,
        });
        resultado = await window.api.get(`/api/relatorios/notas-fiscais?${params}`);
      }
      setData(resultado);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };
  const exportToPDF = () => {
    if (!data) return;
    let cabecalhos;
    let linhas;
    let titulo;
    if (tipoRelatorio === 'vendas' && data.vendas) {
      titulo = 'Relatório de Vendas por Período';
      cabecalhos = ['#', 'Data', 'Cliente', 'Vendedor', 'Pagamento', 'Total'];
      linhas = data.vendas.map((venda) => [
        venda.id,
        new Date(venda.data).toLocaleString('pt-BR'),
        venda.cliente_nome || '-',
        venda.vendedor_nome || venda.usuario_nome || '-',
        venda.forma_pagamento,
        formatCurrency(venda.total),
      ]);
    } else {
      if (tipoRelatorio === 'vendas-canceladas' && data.vendas) {
        titulo = 'Relatório de Vendas Canceladas';
        cabecalhos = ['#', 'Data', 'Cliente', 'Status', 'Motivo', 'Total'];
        linhas = data.vendas.map((venda) => [
          venda.id,
          new Date(venda.data).toLocaleString('pt-BR'),
          venda.cliente_nome || '-',
          venda.status === 'devolvida' ? 'Devolvida' : 'Cancelada',
          venda.motivo_cancelamento || '-',
          formatCurrency(venda.total),
        ]);
      } else {
        if (tipoRelatorio === 'mais-vendidos' && data.length) {
          titulo = 'Produtos Mais Vendidos';
          cabecalhos = ['Produto', 'Categoria', 'Qtd Vendida', 'Total'];
          linhas = data.map((produto) => [
            produto.nome,
            produto.categoria || '-',
            produto.qtd_vendida,
            formatCurrency(produto.total),
          ]);
        } else {
          if (tipoRelatorio === 'estoque-valor' && data.length) {
            titulo = 'Valor em Estoque';
            cabecalhos = ['Produto', 'Categoria', 'Qtd', 'Valor Venda', 'Valor Custo'];
            linhas = data.map((produto) => [
              produto.nome,
              produto.categoria || '-',
              produto.qtd_total,
              formatCurrency(produto.valor_venda),
              formatCurrency(produto.valor_custo),
            ]);
          } else {
            if (tipoRelatorio === 'por-vendedor' && data.length) {
              titulo = 'Vendas por Vendedor';
              cabecalhos = ['Vendedor', 'Qtd Vendas', 'Total'];
              linhas = data.map((vendedor) => [
                vendedor.nome,
                vendedor.qtd_vendas,
                formatCurrency(vendedor.total),
              ]);
            } else {
              if (tipoRelatorio === 'comissoes' && data.length) {
                titulo = 'Relatório de Comissões';
                cabecalhos = ['Vendedor', 'Comissão %', 'Qtd Vendas', 'Total Vendas', 'Comissão R$'];
                linhas = data.map((vendedor) => [
                  vendedor.nome,
                  `${vendedor.comissao_pct}%`,
                  vendedor.qtd_vendas,
                  formatCurrency(vendedor.total_vendas),
                  formatCurrency(vendedor.comissao_valor),
                ]);
              } else {
                if (tipoRelatorio === 'margem-lucro' && Array.isArray(data) && data.length) {
                  titulo = 'Margem de Lucro por Produto';
                  cabecalhos = ['Produto', 'Qtd', 'Receita', 'Custo', 'Lucro', 'Margem %'];
                  linhas = data.map((produto) => [
                    produto.nome,
                    produto.qtd,
                    formatCurrency(produto.receita),
                    formatCurrency(produto.custo),
                    formatCurrency(produto.lucro),
                    `${produto.margem_pct.toFixed(1)}%`,
                  ]);
                } else {
                  if (tipoRelatorio === 'ranking-clientes' && Array.isArray(data) && data.length) {
                    titulo = 'Ranking de Clientes';
                    cabecalhos = ['#', 'Cliente', 'Telefone', 'Compras', 'Ticket Médio', 'Total Gasto'];
                    linhas = data.map((cliente, idx) => [
                      idx + 1,
                      cliente.nome,
                      cliente.telefone || '-',
                      cliente.qtd_compras,
                      formatCurrency(cliente.ticket_medio),
                      formatCurrency(cliente.total_gasto),
                    ]);
                  } else {
                    if (tipoRelatorio === 'giro-estoque' && data.produtos) {
                      titulo = `Giro de Estoque — ${data.dias} dias`;
                      cabecalhos = ['Produto', 'Estoque Atual', 'Vendido', 'Média Diária', 'Dias Restantes'];
                      linhas = data.produtos.map((produto) => [
                        produto.nome,
                        produto.estoque_atual,
                        produto.vendido_periodo,
                        produto.media_diaria,
                        produto.dias_restantes === null ? '—' : `${produto.dias_restantes}`,
                      ]);
                    } else {
                      if (tipoRelatorio === 'notas-fiscais' && data.notas) {
                        titulo = `Saída de Notas Fiscais — ${mesNotas}`;
                        cabecalhos = ['Nº', 'Série', 'Data', 'Cliente', 'Venda', 'Valor'];
                        linhas = data.notas.map((nota) => [
                          nota.numero ?? '-',
                          nota.serie ?? '-',
                          nota.data ? new Date(nota.data).toLocaleDateString('pt-BR') : '-',
                          nota.cliente_nome || 'Consumidor',
                          `#${nota.venda_id}`,
                          formatCurrency(nota.valor),
                        ]);
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    const rodape = data.resumo
      ? `Total Geral: ${formatCurrency(data.resumo.total_geral != null ? data.resumo.total_geral : data.resumo.valor_total)}`
      : `${linhas.length} registros`;
    exportPDF({
      title: titulo,
      headers: cabecalhos,
      data: linhas,
      footer: rodape,
      filename: `relatorio-${tipoRelatorio}-${new Date().toISOString().split('T')[0]}.pdf`,
    });
  };
  const escapeCSV = (valor) => {
    const texto = String(valor ?? '');
    return texto.includes(',') ||
      texto.includes('"') ||
      texto.includes(`
`)
      ? '"' + texto.replace(/"/g, '""') + '"'
      : texto;
  };
  const exportCSV = () => {
    if (!data) return;
    let csv = '';
    if (tipoRelatorio === 'vendas' && data.vendas) {
      csv = `ID,Data,Cliente,Vendedor,Pagamento,Total
`;
      data.vendas.forEach((venda) => {
        csv +=
          [
            venda.id,
            new Date(venda.data).toLocaleString('pt-BR'),
            venda.cliente_nome || '-',
            venda.vendedor_nome || venda.usuario_nome || '-',
            venda.forma_pagamento,
            venda.total,
          ]
            .map(escapeCSV)
            .join(',') +
          `
`;
      });
    } else {
      if (tipoRelatorio === 'vendas-canceladas' && data.vendas) {
        csv = `ID,Data,Cliente,Status,Motivo,Total
`;
        data.vendas.forEach((venda) => {
          csv +=
            [
              venda.id,
              new Date(venda.data).toLocaleString('pt-BR'),
              venda.cliente_nome || '-',
              venda.status === 'devolvida' ? 'Devolvida' : 'Cancelada',
              venda.motivo_cancelamento || '-',
              venda.total,
            ]
              .map(escapeCSV)
              .join(',') +
            `
`;
        });
      } else {
        if (tipoRelatorio === 'mais-vendidos' && data.length) {
          csv = `Produto,Categoria,Qtd Vendida,Total
`;
          data.forEach((produto) => {
            csv +=
              [produto.nome, produto.categoria || '-', produto.qtd_vendida, produto.total]
                .map(escapeCSV)
                .join(',') +
              `
`;
          });
        } else {
          if (tipoRelatorio === 'estoque-valor' && data.length) {
            csv = `Produto,Categoria,Qtd Total,Valor Venda,Valor Custo
`;
            data.forEach((produto) => {
              csv +=
                [
                  produto.nome,
                  produto.categoria || '-',
                  produto.qtd_total,
                  produto.valor_venda,
                  produto.valor_custo,
                ]
                  .map(escapeCSV)
                  .join(',') +
                `
`;
            });
          } else {
            if (tipoRelatorio === 'por-vendedor' && data.length) {
              csv = `Vendedor,Qtd Vendas,Total
`;
              data.forEach((vendedor) => {
                csv +=
                  [vendedor.nome, vendedor.qtd_vendas, vendedor.total].map(escapeCSV).join(',') +
                  `
`;
              });
            } else {
              if (tipoRelatorio === 'margem-lucro' && Array.isArray(data)) {
                csv = `Produto,Qtd,Receita,Custo,Lucro,Margem %
`;
                data.forEach((produto) => {
                  csv +=
                    [
                      produto.nome,
                      produto.qtd,
                      produto.receita,
                      produto.custo,
                      produto.lucro,
                      produto.margem_pct.toFixed(2),
                    ]
                      .map(escapeCSV)
                      .join(',') +
                    `
`;
                });
              } else {
                if (tipoRelatorio === 'ranking-clientes' && Array.isArray(data)) {
                  csv = `Cliente,Telefone,Compras,Ticket Médio,Total Gasto,Última Compra
`;
                  data.forEach((cliente) => {
                    csv +=
                      [
                        cliente.nome,
                        cliente.telefone || '',
                        cliente.qtd_compras,
                        cliente.ticket_medio.toFixed(2),
                        cliente.total_gasto.toFixed(2),
                        cliente.ultima_compra || '',
                      ]
                        .map(escapeCSV)
                        .join(',') +
                      `
`;
                  });
                } else {
                  if (tipoRelatorio === 'giro-estoque' && data.produtos) {
                    csv = `Produto,Estoque Atual,Vendido,Média Diária,Dias Restantes
`;
                    data.produtos.forEach((produto) => {
                      csv +=
                        [
                          produto.nome,
                          produto.estoque_atual,
                          produto.vendido_periodo,
                          produto.media_diaria,
                          produto.dias_restantes ?? '',
                        ]
                          .map(escapeCSV)
                          .join(',') +
                        `
`;
                    });
                  } else {
                    if (tipoRelatorio === 'notas-fiscais' && data.notas) {
                      csv = `Numero,Serie,Chave,Data,Cliente,Venda,Valor
`;
                      data.notas.forEach((nota) => {
                        csv +=
                          [
                            nota.numero ?? '',
                            nota.serie ?? '',
                            nota.chave || '',
                            nota.data ? new Date(nota.data).toLocaleDateString('pt-BR') : '',
                            nota.cliente_nome || 'Consumidor',
                            nota.venda_id,
                            nota.valor,
                          ]
                            .map(escapeCSV)
                            .join(',') +
                          `
`;
                      });
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    const blob = new Blob([csv], {
      type: 'text/csv',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-${tipoRelatorio}-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const escXml = (valor) =>
    String(valor ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const buildReportRows = () => {
    let titulo = '';
    let cabecalhos = [];
    let linhas = [];
    if (tipoRelatorio === 'vendas' && data != null && data.vendas) {
      titulo = 'Vendas por Período';
      cabecalhos = ['ID', 'Data', 'Cliente', 'Vendedor', 'Pagamento', 'Total'];
      linhas = data.vendas.map((venda) => [
        venda.id,
        new Date(venda.data).toLocaleString('pt-BR'),
        venda.cliente_nome || '-',
        venda.vendedor_nome || venda.usuario_nome || '-',
        venda.forma_pagamento,
        Number(venda.total).toFixed(2),
      ]);
    } else {
      if (tipoRelatorio === 'vendas-canceladas' && data != null && data.vendas) {
        titulo = 'Vendas Canceladas';
        cabecalhos = ['ID', 'Data', 'Cliente', 'Status', 'Motivo', 'Total'];
        linhas = data.vendas.map((venda) => [
          venda.id,
          new Date(venda.data).toLocaleString('pt-BR'),
          venda.cliente_nome || '-',
          venda.status === 'devolvida' ? 'Devolvida' : 'Cancelada',
          venda.motivo_cancelamento || '-',
          Number(venda.total).toFixed(2),
        ]);
      } else {
        if (tipoRelatorio === 'mais-vendidos' && data != null && data.length) {
          titulo = 'Mais Vendidos';
          cabecalhos = ['Produto', 'Categoria', 'Qtd Vendida', 'Total'];
          linhas = data.map((produto) => [
            produto.nome,
            produto.categoria || '-',
            produto.qtd_vendida,
            Number(produto.total).toFixed(2),
          ]);
        } else {
          if (tipoRelatorio === 'estoque-valor' && data != null && data.length) {
            titulo = 'Valor em Estoque';
            cabecalhos = ['Produto', 'Categoria', 'Qtd Total', 'Valor Venda', 'Valor Custo'];
            linhas = data.map((produto) => [
              produto.nome,
              produto.categoria || '-',
              produto.qtd_total,
              Number(produto.valor_venda).toFixed(2),
              Number(produto.valor_custo).toFixed(2),
            ]);
          } else {
            if (tipoRelatorio === 'por-vendedor' && data != null && data.length) {
              titulo = 'Vendas por Vendedor';
              cabecalhos = ['Vendedor', 'Qtd Vendas', 'Total'];
              linhas = data.map((vendedor) => [
                vendedor.nome,
                vendedor.qtd_vendas,
                Number(vendedor.total).toFixed(2),
              ]);
            } else {
              if (tipoRelatorio === 'comissoes' && data != null && data.length) {
                titulo = 'Comissões por Vendedor';
                cabecalhos = ['Vendedor', 'Comissão %', 'Qtd Vendas', 'Total Vendas', 'Comissão R$'];
                linhas = data.map((vendedor) => [
                  vendedor.nome,
                  vendedor.comissao_pct,
                  vendedor.qtd_vendas,
                  Number(vendedor.total_vendas).toFixed(2),
                  Number(vendedor.comissao_valor).toFixed(2),
                ]);
              } else {
                if (tipoRelatorio === 'margem-lucro' && Array.isArray(data)) {
                  titulo = 'Margem de Lucro';
                  cabecalhos = ['Produto', 'Qtd', 'Receita', 'Custo', 'Lucro', 'Margem %'];
                  linhas = data.map((produto) => [
                    produto.nome,
                    produto.qtd,
                    Number(produto.receita).toFixed(2),
                    Number(produto.custo).toFixed(2),
                    Number(produto.lucro).toFixed(2),
                    Number(produto.margem_pct).toFixed(2),
                  ]);
                } else {
                  if (tipoRelatorio === 'ranking-clientes' && Array.isArray(data)) {
                    titulo = 'Ranking de Clientes';
                    cabecalhos = [
                      'Cliente',
                      'Telefone',
                      'Compras',
                      'Ticket Médio',
                      'Total Gasto',
                      'Última Compra',
                    ];
                    linhas = data.map((cliente) => [
                      cliente.nome,
                      cliente.telefone || '',
                      cliente.qtd_compras,
                      Number(cliente.ticket_medio).toFixed(2),
                      Number(cliente.total_gasto).toFixed(2),
                      cliente.ultima_compra || '',
                    ]);
                  } else {
                    if (tipoRelatorio === 'giro-estoque' && data != null && data.produtos) {
                      titulo = `Giro de Estoque (${data.dias} dias)`;
                      cabecalhos = ['Produto', 'Estoque Atual', 'Vendido', 'Média Diária', 'Dias Restantes'];
                      linhas = data.produtos.map((produto) => [
                        produto.nome,
                        produto.estoque_atual,
                        produto.vendido_periodo,
                        produto.media_diaria,
                        produto.dias_restantes ?? '',
                      ]);
                    } else {
                      if (tipoRelatorio === 'notas-fiscais' && data != null && data.notas) {
                        titulo = `Saída de Notas Fiscais (${mesNotas})`;
                        cabecalhos = ['Número', 'Série', 'Chave', 'Data', 'Cliente', 'Venda', 'Valor'];
                        linhas = data.notas.map((nota) => [
                          nota.numero ?? '',
                          nota.serie ?? '',
                          nota.chave || '',
                          nota.data ? new Date(nota.data).toLocaleDateString('pt-BR') : '',
                          nota.cliente_nome || 'Consumidor',
                          nota.venda_id,
                          Number(nota.valor).toFixed(2),
                        ]);
                      } else {
                        if (tipoRelatorio === 'comparativo-mensal' && Array.isArray(data)) {
                          titulo = 'Comparativo Mensal';
                          cabecalhos = ['Mês', 'Qtd Vendas', 'Receita', 'Ticket Médio'];
                          linhas = data.map((mesComparado) => [
                            mesComparado.mes,
                            mesComparado.qtd_vendas,
                            Number(mesComparado.receita).toFixed(2),
                            Number(mesComparado.ticket_medio).toFixed(2),
                          ]);
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    return {
      title: titulo,
      headers: cabecalhos,
      rows: linhas,
    };
  };
  const exportXLSX = () => {
    if (!data) return;
    const { title, headers, rows } = buildReportRows();
    if (!headers.length) return;
    const ehNumero = (valor) =>
      typeof valor == 'number' || (typeof valor == 'string' && /^-?\d+(\.\d+)?$/.test(valor));
    const montarLinha = (celulas) =>
      celulas
        .map((celula) =>
          ehNumero(celula)
            ? `<Cell><Data ss:Type="Number">${escXml(celula)}</Data></Cell>`
            : `<Cell><Data ss:Type="String">${escXml(celula)}</Data></Cell>`,
        )
        .join('');
    const linhaCabecalho = `<Row>${headers.map((cabecalho) => `<Cell ss:StyleID="sH"><Data ss:Type="String">${escXml(cabecalho)}</Data></Cell>`).join('')}</Row>`;
    const linhasCorpo = rows.map((linha) => `<Row>${montarLinha(linha)}</Row>`).join('');
    const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="sH"><Font ss:Bold="1"/><Interior ss:Color="#D9E1F2" ss:Pattern="Solid"/></Style>
 </Styles>
 <Worksheet ss:Name="${escXml(title || 'Relatorio')}">
  <Table>
   ${linhaCabecalho}
   ${linhasCorpo}
  </Table>
 </Worksheet>
</Workbook>`;
    const blob = new Blob(['\uFEFF', xml], {
      type: 'application/vnd.ms-excel',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-${tipoRelatorio}-${new Date().toISOString().split('T')[0]}.xls`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const nomeTagXml = (cabecalho) => {
    const nome = String(cabecalho)
      .replace(/%/g, ' pct')
      .replace(/R\$/g, ' valor')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!nome) return 'campo';
    return /^[0-9]/.test(nome) ? `_${nome}` : nome;
  };
  const exportXML = () => {
    if (!data) return;
    const { title, headers, rows } = buildReportRows();
    if (!headers.length) return;
    const textoXml = (valor) => escXml(String(valor ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''));
    const tags = headers.map(nomeTagXml);
    const atributos = [
      `tipo="${textoXml(tipoRelatorio)}"`,
      `titulo="${textoXml(title)}"`,
      `gerado_em="${new Date().toISOString()}"`,
      `total_registros="${rows.length}"`,
    ];
    if (tipoRelatorio === 'notas-fiscais') {
      atributos.push(`mes="${textoXml(mesNotas)}"`);
    } else {
      if (dataInicio) atributos.push(`data_inicio="${textoXml(dataInicio)}"`);
      if (dataFim) atributos.push(`data_fim="${textoXml(dataFim)}"`);
    }
    const registros = rows
      .map(
        (linha) =>
          `  <registro>\n${linha.map((celula, idx) => `    <${tags[idx]}>${textoXml(celula)}</${tags[idx]}>`).join('\n')}\n  </registro>`,
      )
      .join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<relatorio ${atributos.join(' ')}>\n${registros}\n</relatorio>\n`;
    const blob = new Blob([xml], {
      type: 'application/xml',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-${tipoRelatorio}-${new Date().toISOString().split('T')[0]}.xml`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div>
      <h1
        style={{
          marginBottom: 24,
        }}
      >
        Relatórios
      </h1>
      <div
        className="card"
        style={{
          marginBottom: 24,
        }}
      >
        <div className="form-row">
          <div className="form-group">
            <label>Tipo de Relatório</label>
            <select
              value={tipoRelatorio}
              onChange={(evt) => {
                setTipoRelatorio(evt.target.value);
                setData(null);
              }}
            >
              <option value="vendas">Vendas por Período</option>
              <option value="vendas-canceladas">Vendas Canceladas</option>
              <option value="mais-vendidos">Mais Vendidos</option>
              <option value="estoque-valor">Valor em Estoque</option>
              <option value="por-vendedor">Vendas por Vendedor</option>
              <option value="comissoes">Comissões por Vendedor</option>
              <option value="margem-lucro">Margem de Lucro por Produto</option>
              <option value="ranking-clientes">Ranking de Clientes</option>
              <option value="giro-estoque">Giro de Estoque (30 dias)</option>
              <option value="comparativo-mensal">Comparativo Mensal</option>
              <option value="notas-fiscais">Saída de Notas Fiscais</option>
            </select>
          </div>
          {tipoRelatorio === 'notas-fiscais' ? (
            <div className="form-group">
              <label>Mês/Ano</label>
              <input type="month" value={mesNotas} onChange={(evt) => setMesNotas(evt.target.value)} />
            </div>
          ) : (
            <>
              <div className="form-group">
                <label>Data Início</label>
                <input type="date" value={dataInicio} onChange={(evt) => setDataInicio(evt.target.value)} />
              </div>
              <div className="form-group">
                <label>Data Fim</label>
                <input type="date" value={dataFim} onChange={(evt) => setDataFim(evt.target.value)} />
              </div>
            </>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            gap: 8,
            marginTop: 8,
          }}
        >
          <button className="btn-primary" onClick={gerarRelatorio} disabled={loading}>
            {loading ? 'Gerando...' : 'Gerar Relatório'}
          </button>
          {data && (
            <>
              <button className="btn-secondary" onClick={exportCSV}>
                Exportar CSV
              </button>
              <button className="btn-secondary" onClick={exportXLSX}>
                Exportar Excel
              </button>
              <button className="btn-secondary" onClick={exportXML}>
                Exportar XML
              </button>
              <button className="btn-secondary" onClick={exportToPDF}>
                Exportar PDF
              </button>
            </>
          )}
        </div>
      </div>
      {data && (
        <div className="card">
          {tipoRelatorio === 'vendas' && data.vendas && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Resultado: {data.vendas.length} vendas
                {data.resumo && ` | Total: ${formatCurrency(data.resumo.total_geral)}`}
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Data</th>
                    <th>Cliente</th>
                    <th>Vendedor</th>
                    <th>Pagamento</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.vendas.map((venda) => (
                    <tr key={venda.id}>
                      <td>{venda.id}</td>
                      <td>{new Date(venda.data).toLocaleString('pt-BR')}</td>
                      <td>{venda.cliente_nome || '-'}</td>
                      <td>{venda.vendedor_nome || venda.usuario_nome || '-'}</td>
                      <td>{venda.forma_pagamento}</td>
                      <td
                        style={{
                          fontWeight: 600,
                        }}
                      >
                        {formatCurrency(venda.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {tipoRelatorio === 'vendas-canceladas' && data.vendas && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Resultado: {data.vendas.length} venda(s) cancelada(s)/devolvida(s)
              </h3>
              {data.vendas.length === 0 ? (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 20,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhuma venda cancelada no período.
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Data</th>
                      <th>Cliente</th>
                      <th>Status</th>
                      <th>Motivo</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.vendas.map((venda) => (
                      <tr key={venda.id}>
                        <td>{venda.id}</td>
                        <td>{new Date(venda.data).toLocaleString('pt-BR')}</td>
                        <td>{venda.cliente_nome || '-'}</td>
                        <td>
                          {venda.status === 'devolvida' ? (
                            <span
                              className="badge"
                              style={{
                                background: '#9b59b6',
                                color: 'white',
                              }}
                            >
                              Devolvida
                            </span>
                          ) : (
                            <span className="badge badge-danger">Cancelada</span>
                          )}
                        </td>
                        <td
                          style={{
                            fontSize: 13,
                            maxWidth: 280,
                          }}
                          title={venda.motivo_cancelamento || ''}
                        >
                          {venda.motivo_cancelamento || '-'}
                        </td>
                        <td
                          style={{
                            textDecoration: 'line-through',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {formatCurrency(venda.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          {tipoRelatorio === 'mais-vendidos' && data.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Produtos Mais Vendidos
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Categoria</th>
                    <th>Qtd Vendida</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((produto) => (
                    <tr key={produto.nome}>
                      <td>{produto.nome}</td>
                      <td>{produto.categoria || '-'}</td>
                      <td>{produto.qtd_vendida}</td>
                      <td
                        style={{
                          fontWeight: 600,
                        }}
                      >
                        {formatCurrency(produto.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {tipoRelatorio === 'estoque-valor' && data.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Valor em Estoque
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Categoria</th>
                    <th>Qtd</th>
                    <th>Valor Venda</th>
                    <th>Valor Custo</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((produto) => (
                    <tr key={produto.nome}>
                      <td>{produto.nome}</td>
                      <td>{produto.categoria || '-'}</td>
                      <td>{produto.qtd_total}</td>
                      <td
                        style={{
                          fontWeight: 600,
                        }}
                      >
                        {formatCurrency(produto.valor_venda)}
                      </td>
                      <td>{formatCurrency(produto.valor_custo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {tipoRelatorio === 'por-vendedor' && data.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Vendas por Vendedor
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Vendedor</th>
                    <th>Qtd Vendas</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((vendedor) => (
                    <tr key={vendedor.usuario_id}>
                      <td>{vendedor.nome}</td>
                      <td>{vendedor.qtd_vendas}</td>
                      <td
                        style={{
                          fontWeight: 600,
                        }}
                      >
                        {formatCurrency(vendedor.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {tipoRelatorio === 'comissoes' && Array.isArray(data) && data.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Comissões por Vendedor
                {dataInicio &&
                  dataFim &&
                  ` — ${new Date(dataInicio + 'T00:00:00').toLocaleDateString('pt-BR')} a ${new Date(dataFim + 'T00:00:00').toLocaleDateString('pt-BR')}`}
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Vendedor</th>
                    <th>Comissão %</th>
                    <th>Qtd Vendas</th>
                    <th>Total Vendas</th>
                    <th>Comissão R$</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((vendedor) => (
                    <tr key={vendedor.usuario_id}>
                      <td>
                        <strong>{vendedor.nome}</strong>
                      </td>
                      <td>{vendedor.comissao_pct}%</td>
                      <td>{vendedor.qtd_vendas}</td>
                      <td>{formatCurrency(vendedor.total_vendas)}</td>
                      <td
                        style={{
                          fontWeight: 700,
                          color: 'var(--success)',
                        }}
                      >
                        {formatCurrency(vendedor.comissao_valor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div
                style={{
                  marginTop: 12,
                  textAlign: 'right',
                  fontWeight: 700,
                  fontSize: 16,
                }}
              >
                Total Comissões:{' '}
                {formatCurrency(data.reduce((acc, vendedor) => acc + vendedor.comissao_valor, 0))}
              </div>
            </>
          )}
          {tipoRelatorio === 'margem-lucro' && Array.isArray(data) && data.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Margem de Lucro por Produto
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Qtd</th>
                    <th>Receita</th>
                    <th>Custo</th>
                    <th>Lucro</th>
                    <th>Margem %</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((produto) => (
                    <tr key={produto.produto_id}>
                      <td>{produto.nome}</td>
                      <td>{produto.qtd}</td>
                      <td>{formatCurrency(produto.receita)}</td>
                      <td>{formatCurrency(produto.custo)}</td>
                      <td
                        style={{
                          fontWeight: 600,
                          color: produto.lucro >= 0 ? 'var(--success)' : 'var(--danger)',
                        }}
                      >
                        {formatCurrency(produto.lucro)}
                      </td>
                      <td>{Number(produto.margem_pct || 0).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div
                style={{
                  marginTop: 12,
                  textAlign: 'right',
                  fontWeight: 700,
                }}
              >
                Lucro Total: {formatCurrency(data.reduce((acc, produto) => acc + produto.lucro, 0))}
              </div>
            </>
          )}
          {tipoRelatorio === 'ranking-clientes' && Array.isArray(data) && data.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Ranking de Clientes
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Cliente</th>
                    <th>Telefone</th>
                    <th>Compras</th>
                    <th>Ticket Médio</th>
                    <th>Total Gasto</th>
                    <th>Última Compra</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((cliente, idx) => (
                    <tr key={cliente.cliente_id}>
                      <td>{idx + 1}</td>
                      <td>
                        <strong>{cliente.nome}</strong>
                      </td>
                      <td>{cliente.telefone || '-'}</td>
                      <td>{cliente.qtd_compras}</td>
                      <td>{formatCurrency(cliente.ticket_medio)}</td>
                      <td
                        style={{
                          fontWeight: 700,
                          color: 'var(--accent)',
                        }}
                      >
                        {formatCurrency(cliente.total_gasto)}
                      </td>
                      <td
                        style={{
                          fontSize: 12,
                        }}
                      >
                        {cliente.ultima_compra
                          ? new Date(cliente.ultima_compra).toLocaleDateString('pt-BR')
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {tipoRelatorio === 'giro-estoque' && data.produtos && data.produtos.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Giro de Estoque — últimos {data.dias} dias
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Estoque Atual</th>
                    <th>Vendido</th>
                    <th>Média Diária</th>
                    <th>Dias Restantes</th>
                  </tr>
                </thead>
                <tbody>
                  {data.produtos.map((produto) => (
                    <tr key={produto.produto_id}>
                      <td>{produto.nome}</td>
                      <td>{produto.estoque_atual}</td>
                      <td>{produto.vendido_periodo}</td>
                      <td>{produto.media_diaria}</td>
                      <td
                        style={{
                          color:
                            produto.dias_restantes !== null && produto.dias_restantes < 7
                              ? 'var(--danger)'
                              : 'inherit',
                          fontWeight:
                            produto.dias_restantes !== null && produto.dias_restantes < 7 ? 600 : 400,
                        }}
                      >
                        {produto.dias_restantes === null ? '—' : `${produto.dias_restantes} dias`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {tipoRelatorio === 'comparativo-mensal' && data.atual && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Comparativo Mensal
              </h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 12,
                }}
              >
                <div
                  className="card"
                  style={{
                    background: 'var(--bg-secondary)',
                  }}
                >
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Mês Anterior ({data.mes_anterior})
                  </p>
                  <p
                    style={{
                      fontSize: 26,
                      fontWeight: 700,
                    }}
                  >
                    {formatCurrency(data.anterior.total)}
                  </p>
                  <p
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {data.anterior.qtd} vendas | Ticket: {formatCurrency(data.anterior.ticket_medio)}
                  </p>
                </div>
                <div
                  className="card"
                  style={{
                    background: 'var(--bg-secondary)',
                  }}
                >
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Mês Atual ({data.mes_atual})
                  </p>
                  <p
                    style={{
                      fontSize: 26,
                      fontWeight: 700,
                      color: 'var(--accent)',
                    }}
                  >
                    {formatCurrency(data.atual.total)}
                  </p>
                  <p
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {data.atual.qtd} vendas | Ticket: {formatCurrency(data.atual.ticket_medio)}
                  </p>
                </div>
                <div
                  className="card"
                  style={{
                    background: 'var(--bg-secondary)',
                  }}
                >
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Variação
                  </p>
                  <p
                    style={{
                      fontSize: 32,
                      fontWeight: 700,
                      color:
                        data.variacao_pct === null
                          ? 'var(--text-secondary)'
                          : data.variacao_pct >= 0
                            ? 'var(--success)'
                            : 'var(--danger)',
                    }}
                  >
                    {data.variacao_pct === null
                      ? '—'
                      : `${data.variacao_pct >= 0 ? '+' : ''}${data.variacao_pct.toFixed(1)}%`}
                  </p>
                </div>
              </div>
            </>
          )}
          {tipoRelatorio === 'notas-fiscais' && data.notas && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Saída de Notas Fiscais — {mesNotas}
                {data.resumo &&
                  ` | ${data.resumo.qtd} nota(s) | Total: ${formatCurrency(data.resumo.valor_total)}`}
              </h3>
              {data.notas.length === 0 ? (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 20,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhuma nota autorizada no mês.
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Nº</th>
                      <th>Série</th>
                      <th>Data</th>
                      <th>Cliente</th>
                      <th>Venda</th>
                      <th>Chave</th>
                      <th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.notas.map((nota) => (
                      <tr key={nota.id}>
                        <td>{nota.numero ?? '-'}</td>
                        <td>{nota.serie ?? '-'}</td>
                        <td>{nota.data ? new Date(nota.data).toLocaleDateString('pt-BR') : '-'}</td>
                        <td>{nota.cliente_nome || 'Consumidor'}</td>
                        <td>#{nota.venda_id}</td>
                        <td
                          style={{
                            fontSize: 11,
                            fontFamily: 'monospace',
                            wordBreak: 'break-all',
                            maxWidth: 220,
                          }}
                          title={nota.chave}
                        >
                          {nota.chave || '-'}
                        </td>
                        <td
                          style={{
                            fontWeight: 600,
                          }}
                        >
                          {formatCurrency(nota.valor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          {(tipoRelatorio === 'mais-vendidos' ||
            tipoRelatorio === 'estoque-valor' ||
            tipoRelatorio === 'por-vendedor' ||
            tipoRelatorio === 'comissoes' ||
            tipoRelatorio === 'margem-lucro' ||
            tipoRelatorio === 'ranking-clientes') &&
            Array.isArray(data) &&
            data.length === 0 && (
              <p
                style={{
                  textAlign: 'center',
                  padding: 20,
                  color: 'var(--text-secondary)',
                }}
              >
                Sem dados para exibir
              </p>
            )}
          {tipoRelatorio === 'giro-estoque' && data.produtos && data.produtos.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Sem movimentação no período
            </p>
          )}
          {tipoRelatorio === 'vendas' && data.vendas && data.vendas.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Nenhuma venda no período
            </p>
          )}
        </div>
      )}
    </div>
  );
}

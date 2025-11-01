import { renderToStream } from "@react-pdf/renderer";
import type { AnalysisReport } from "@wintrbetter/shared";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 32,
    fontSize: 12,
    fontFamily: "Helvetica",
    color: "#1f2933"
  },
  title: {
    fontSize: 18,
    marginBottom: 12
  },
  subtitle: {
    fontSize: 14,
    marginTop: 12,
    marginBottom: 4
  },
  listItem: {
    marginBottom: 4
  },
  tableHeader: {
    flexDirection: "row",
    fontSize: 10,
    marginTop: 8,
    marginBottom: 4
  },
  tableRow: {
    flexDirection: "row",
    fontSize: 10,
    marginBottom: 2
  },
  col: {
    flex: 1,
    paddingRight: 8
  }
});

export async function buildReportPdf(report: AnalysisReport): Promise<Buffer> {
  const doc = (
    <Document title={`WintrBetter report ${report.shareSlug}`}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>WintrBetter Chess Report</Text>
        {report.opening && <Text>Opening: {report.opening}</Text>}
        <Text>Share slug: {report.shareSlug}</Text>
        <Text>Generated: {new Date().toISOString()}</Text>

        <Text style={styles.subtitle}>Summary</Text>
        <View>
          <Text style={styles.listItem}>Moves analysed: {report.summary.totalMoves}</Text>
          <Text style={styles.listItem}>Blunders: {report.summary.totalBlunders}</Text>
          <Text style={styles.listItem}>Mistakes: {report.summary.totalMistakes}</Text>
          <Text style={styles.listItem}>Inaccuracies: {report.summary.totalInaccuracies}</Text>
          {report.summary.averageCentipawnLoss !== undefined && (
            <Text style={styles.listItem}>
              Average CPL: {report.summary.averageCentipawnLoss.toFixed(2)}
            </Text>
          )}
        </View>

        <Text style={styles.subtitle}>Key moves</Text>
        <View style={styles.tableHeader}>
          <Text style={[styles.col, { flex: 0.3 }]}>#</Text>
          <Text style={[styles.col, { flex: 0.7 }]}>Move</Text>
          <Text style={[styles.col, { flex: 1 }]}>Class</Text>
          <Text style={[styles.col, { flex: 0.7 }]}>Delta cp</Text>
          <Text style={[styles.col, { flex: 1.3 }]}>Suggested</Text>
        </View>
        {report.moves.slice(0, 20).map((move) => (
          <View key={move.uci + move.ply} style={styles.tableRow}>
            <Text style={[styles.col, { flex: 0.3 }]}>{move.moveNumber}</Text>
            <Text style={[styles.col, { flex: 0.7 }]}>{move.san}</Text>
            <Text style={[styles.col, { flex: 1 }]}>{move.classification}</Text>
            <Text style={[styles.col, { flex: 0.7 }]}>{move.delta.toFixed(0)}</Text>
            <Text style={[styles.col, { flex: 1.3 }]}>{move.bestLine?.join(" ") ?? "-"}</Text>
          </View>
        ))}
      </Page>
    </Document>
  );

  const stream = await renderToStream(doc);
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}


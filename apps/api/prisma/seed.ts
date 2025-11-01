import { PrismaClient, GameSource, JobStatus } from "@prisma/client";

const prisma = new PrismaClient();

const samplePGN = `
[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[Round "?"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6
7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7
12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7
16.Qb8+ Nxb8 17.Rd8# 1-0
`;

async function main() {
  const user = await prisma.user.upsert({
    where: { email: "demo@wintrbetter.dev" },
    update: {},
    create: { email: "demo@wintrbetter.dev" }
  });

  const game = await prisma.game.create({
    data: {
      userId: user.id,
      source: GameSource.UPLOAD,
      rawPgn: samplePGN
    }
  });

  await prisma.job.create({
    data: {
      gameId: game.id,
      status: JobStatus.COMPLETED,
      progress: 100
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

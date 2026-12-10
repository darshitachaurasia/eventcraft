import { Prisma, type PrismaClient } from "../../prisma/generated/client.ts";

const publicUser = {
  id: true,
  email: true,
  role: true,
} satisfies Prisma.UserSelect;
export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUser }>;

export function createUserRepository(prisma: PrismaClient) {
  return {
    findForLogin(email: string) {
      return prisma.user.findUnique({
        where: { email },
        select: { ...publicUser, passwordHash: true },
      });
    },
    async create(email: string, passwordHash: string) {
      try {
        return await prisma.user.create({
          data: { email, passwordHash },
          select: publicUser,
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          return null;
        }
        throw error;
      }
    },
  };
}

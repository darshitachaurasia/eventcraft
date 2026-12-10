import { Prisma, type PrismaClient } from "../../prisma/generated/client.ts";

const publicUser = {
  id: true,
  email: true,
  role: true,
} satisfies Prisma.UserSelect;

export function createUserRepository(prisma: PrismaClient) {
  return {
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

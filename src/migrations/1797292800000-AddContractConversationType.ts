import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddContractConversationType1797292800000 implements MigrationInterface {
  name = 'AddContractConversationType1797292800000';
  transaction = false;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."conversations_type_enum" ADD VALUE IF NOT EXISTS 'contract'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "conversations" ALTER COLUMN "type" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."conversations_type_enum" RENAME TO "conversations_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."conversations_type_enum" AS ENUM('direct', 'booking')`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversations" ALTER COLUMN "type" TYPE "public"."conversations_type_enum" USING "type"::"text"::"public"."conversations_type_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."conversations_type_enum_old"`);
  }
}

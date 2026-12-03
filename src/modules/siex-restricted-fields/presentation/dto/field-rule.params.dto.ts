import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { RestrictionRule } from '../../domain';

export class FieldRuleParamsDto {
  @ApiProperty({ example: 'synthetic-field' })
  @IsString()
  @IsNotEmpty()
  idCampo!: string;

  @ApiProperty({ enum: RestrictionRule, enumName: 'RestrictionRule' })
  @IsEnum(RestrictionRule)
  idRegla!: RestrictionRule;
}

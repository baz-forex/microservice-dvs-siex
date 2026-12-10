import {
  BadRequestException,
  Controller,
  Body,
  Delete,
  Get,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Put,
  Res,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { Request } from 'express';
import { MetricsSink } from '../../../common/metrics';
import {
  ApiBody,
  ApiHeaders,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import {
  ADD_RESTRICTIONS,
  EXPORT_RESTRICTED_FIELDS,
  GET_FIELD_RESTRICTIONS,
  LIST_RESTRICTION_RULES,
  LIST_RESTRICTED_FIELDS,
  REMOVE_RESTRICTIONS,
  RESTRICTED_FIELDS_XLSX,
} from '../tokens';
import type {
  AddRestrictionsUseCase,
  ExportRestrictedFieldsUseCase,
  GetFieldRestrictionsUseCase,
  ListRestrictionRulesUseCase,
  ListRestrictedFieldsUseCase,
  RemoveRestrictionsUseCase,
  ModifyRestrictionsCommand,
  RestrictedFieldExport,
} from '../application';
import { RestrictionRule } from '../domain';
import { CorporateProxyGuard } from './corporate-proxy.guard';
import { FieldRuleParamsDto, ModifyRestrictionsDto } from './dto';
import { UseDataEncryption } from '../../../common/data-encryption.decorator';
import { SiexRequestEncryption, SiexResponseEncryption } from './siex-encryption.dto';

const BASE_PATH = 'api/siex/configuraciones/campos-restringidos';

@Controller({ path: BASE_PATH, version: '1' })
@UseGuards(CorporateProxyGuard)
@ApiTags('SIEX/Configuraciones')
@ApiSecurity({ 'proxy-token': [], 'proxy-access': [] })
@ApiHeaders([
  {
    name: 'x-id-correlacion',
    required: false,
    description: 'Identificador de correlación de la solicitud.',
  },
  {
    name: 'x-id-solicitud',
    required: false,
    description: 'Identificador de solicitud usado como fallback de correlación.',
  },
  {
    name: 'x-id-traza',
    required: false,
    description: 'Identificador de traza para diagnóstico y métricas.',
  },
])
export class RestrictedFieldsController {
  constructor(
    @Inject(LIST_RESTRICTED_FIELDS)
    private readonly listUseCase: ListRestrictedFieldsUseCase,
    @Inject(LIST_RESTRICTION_RULES)
    private readonly rulesUseCase: ListRestrictionRulesUseCase,
    @Inject(GET_FIELD_RESTRICTIONS)
    private readonly getUseCase: GetFieldRestrictionsUseCase,
    @Inject(ADD_RESTRICTIONS)
    private readonly addUseCase: AddRestrictionsUseCase,
    @Inject(REMOVE_RESTRICTIONS)
    private readonly removeUseCase: RemoveRestrictionsUseCase,
    @Inject(EXPORT_RESTRICTED_FIELDS)
    private readonly exportUseCase: ExportRestrictedFieldsUseCase,
    @Inject(RESTRICTED_FIELDS_XLSX)
    private readonly xlsxExporter: {
      create(fields: readonly RestrictedFieldExport[]): Promise<Buffer>;
    },
    private readonly metrics: MetricsSink,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Devuelve los campos restringidos activos' })
  @UseDataEncryption(SiexRequestEncryption, SiexResponseEncryption)
  async list() {
    const fields = await this.listUseCase.execute();
    if (fields.length === 0) throw new NotFoundException('No existe información.');
    return fields;
  }

  @Get('descarga')
  @ApiOperation({ summary: 'Descarga la configuración de campos restringidos' })
  @ApiProduces('application/vnd.ms-excel')
  async download(@Res() res: Response): Promise<void> {
    const fields = await this.exportUseCase.execute();
    const workbook = await this.xlsxExporter.create(fields);
    res.status(HttpStatus.OK);
    res.setHeader('Content-Type', 'application/vnd.ms-excel');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="CamposRestringidosSIEX.xlsx"',
    );
    res.send(workbook);
  }

  @Get('reglas')
  @ApiOperation({ summary: 'Devuelve las reglas de campos restringidos' })
  @UseDataEncryption(SiexRequestEncryption, SiexResponseEncryption)
  rules() {
    return this.rulesUseCase.execute();
  }

  @Get(':idCampo/:idRegla')
  @ApiOperation({ summary: 'Devuelve un campo restringido por campo y regla' })
  @ApiParam({ name: 'idCampo', type: String })
  @ApiParam({ name: 'idRegla', enum: RestrictionRule })
  @UseDataEncryption(SiexRequestEncryption, SiexResponseEncryption)
  async get(
    @Param() params: FieldRuleParamsDto,
  ) {
    const field = await this.getUseCase.execute(params.idCampo, params.idRegla);
    if (!field) throw new NotFoundException('No existe información.');
    return field;
  }

  @Put()
  @ApiOperation({ summary: 'Agrega una restricción a varios campos' })
  @ApiBody({ type: ModifyRestrictionsDto })
  @UseDataEncryption(SiexRequestEncryption, SiexResponseEncryption)
  async add(@Body() body: ModifyRestrictionsDto, @Req() request: Request) {
    return this.modify(body, this.addUseCase, request);
  }

  @Delete()
  @ApiOperation({ summary: 'Elimina una restricción de varios campos' })
  @ApiBody({ type: ModifyRestrictionsDto })
  @UseDataEncryption(SiexRequestEncryption, SiexResponseEncryption)
  async remove(@Body() body: ModifyRestrictionsDto, @Req() request: Request) {
    return this.modify(body, this.removeUseCase, request);
  }

  private async modify(
    body: ModifyRestrictionsDto,
    useCase: AddRestrictionsUseCase | RemoveRestrictionsUseCase,
    request: Request,
  ) {
    const started = performance.now();
    const command: ModifyRestrictionsCommand = {
      fieldIds: body.idsCampos,
      rule: body.idRegla,
      restriction: body.restriccion,
    };
    const results = await useCase.execute(command);
    const duplicateCount = results.filter(result => result.status === 'duplicate').length;
    const partial = results.some(result => result.status !== 'updated')
      && results.some(result => result.status === 'updated');
    const requestId = request.header('x-id-solicitud');
    const correlationId = request.header('x-id-correlacion');
    const traceId = request.header('x-id-traza');
    this.metrics.record({
      operation: `${request.method} ${request.path}`,
      status: results.every(result => result.status === 'updated') ? 200 : 400,
      durationMs: performance.now() - started,
      outcome: results.every(result => result.status === 'updated') ? 'success' : 'error',
      partial,
      duplicateCount,
      ...(requestId ? { requestId } : {}),
      ...(correlationId ? { correlationId } : {}),
      ...(traceId ? { traceId } : {}),
    });
    const errors = results
      .filter(result => result.status !== 'updated')
      .map(result => `${result.fieldId}: ${result.status}`);
    if (errors.length > 0) {
      throw new BadRequestException(errors);
    }
    return results;
  }
}

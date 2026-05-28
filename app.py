from flask import Flask, request, jsonify, session
import mysql.connector
from mysql.connector import Error
from flask_cors import CORS
from werkzeug.exceptions import BadRequest
import hashlib
import uuid 
from datetime import datetime, timedelta
import os 
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from decimal import Decimal
import re
from dotenv import load_dotenv

# Carrega as variáveis do ficheiro .env (usado apenas no ambiente local)
load_dotenv()

# Configura o Flask para usar a pasta 'Frontend' para servir o HTML, CSS e JS
app = Flask(__name__, static_folder='Frontend', static_url_path='/')

# Configuração de CORS adaptada para o ambiente unificado
CORS(app, supports_credentials=True)
app.secret_key = os.environ.get('SECRET_KEY', 'CHAVE_PADRAO_SUPER_SECRETA_123') 

# --- Configurações do Banco de Dados via Variáveis de Ambiente ---
DB_CONFIG = {
    'user': os.environ.get('DB_USER'), 
    'password': os.environ.get('DB_PASS'), 
    'host': os.environ.get('DB_HOST'),
    'database': os.environ.get('DB_NAME'), 
    'port': int(os.environ.get('DB_PORT', 3306)) 
}

# --- Configurações de Email via Variáveis de Ambiente ---
SMTP_SERVIDOR = os.environ.get('SMTP_SERVIDOR')
SMTP_PORTA = int(os.environ.get('SMTP_PORTA', 587))
SMTP_EMAIL = os.environ.get('SMTP_EMAIL')
SMTP_SENHA = os.environ.get('SMTP_SENHA')

# --- Rota Raiz: Serve o seu front-end principal ---
@app.route('/', methods=['GET'])
def index():
    return app.send_static_file('index.html')

# --- Rota para o Reset de Senha HTML ---
@app.route('/reset_password.html', methods=['GET'])
def serve_reset_password_html():
    return app.send_static_file('reset_password.html')

def get_db_connection():
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        return conn
    except Error as e:
        print(f"Erro ao conectar ao MySQL: {e}")
        return None

def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

def check_password(hashed_password, provided_password):
    return hashed_password == hash_password(provided_password)

def enviar_email_redefinicao(email_destino, token):
    # O URL de redefinição deve apontar para o seu domínio no Azure quando estiver em produção
    dominio = request.host_url.rstrip('/')
    reset_url = f"{dominio}/reset_password.html?token={token}"
    try:
        assunto = "Redefinição de Senha - System Voucher"
        corpo = f"""
        <html>
        <body>
            <p>Você solicitou a redefinição de senha para o System Voucher.</p>
            <p>Clique no link abaixo para redefinir sua senha:</p>
            <a href="{reset_url}">Redefinir Senha</a>
            <p>Este link é válido por 1 hora.</p>
        </body>
        </html>
        """
        mensagem = MIMEMultipart()
        mensagem['From'] = SMTP_EMAIL
        mensagem['To'] = email_destino
        mensagem['Subject'] = assunto
        mensagem.attach(MIMEText(corpo, 'html'))
        with smtplib.SMTP(SMTP_SERVIDOR, SMTP_PORTA) as servidor:
            servidor.starttls()
            servidor.login(SMTP_EMAIL, SMTP_SENHA)
            servidor.send_message(mensagem)
        print(f"[✓] E-mail de redefinição enviado para {email_destino}")
        return True
    except Exception as e:
        print(f"[ERRO] Falha ao enviar e-mail: {e}")
        return False

def criar_slug_para_codigo(nome):
    slug = nome.lower().replace(' ', '_')
    slug = re.sub(r'[^a-z0-9_]', '', slug)
    return slug

# --- Rotas de Autenticação ---
@app.route('/registro', methods=['POST'])
def registro():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor()
    try:
        data = request.json
        email = data['email']
        senha = data['senha']
        nome = data.get('nome', 'Usuário')
        if not email or not senha: raise BadRequest("Dados de registro incompletos.")
        hashed_senha = hash_password(senha)
        cursor.execute("SELECT id FROM usuarios WHERE email = %s", (email,))
        if cursor.fetchone():
            return jsonify({'erro': 'E-mail já registrado'}), 409
        sql = "INSERT INTO usuarios (email, senha_hash, nome) VALUES (%s, %s, %s)" 
        cursor.execute(sql, (email, hashed_senha, nome))
        conn.commit()
        return jsonify({'sucesso': 'Usuário registrado. Faça login.'}), 201
    except BadRequest as e: return jsonify({'erro': str(e)}), 400
    except Error as e:
        conn.rollback()
        print(f"Erro no registro: {e}")
        return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/login', methods=['POST'])
def login():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        data = request.json
        if not data or 'email' not in data or 'senha' not in data: 
            raise BadRequest("Dados de login incompletos.")
        
        email = data['email']
        senha = data['senha']
        
        cursor.execute("SELECT id, nome, senha_hash, email FROM usuarios WHERE email = %s", (email,))
        user = cursor.fetchone()
        
        if user and check_password(user['senha_hash'], len):
            auth_token = hashlib.sha256(f"{user['id']}{datetime.now().isoformat()}".encode()).hexdigest()
            
            return jsonify({
                'status': 'sucesso', 
                'token': auth_token,
                'nome': user['nome'],
                'email': user['email'],
                'redirect': 'index.html'
            }), 200
        else:
            return jsonify({'erro': 'E-mail ou senha incorretos'}), 401
            
    except BadRequest as e: 
        return jsonify({'erro': str(e)}), 400
    except Error as e:
        print(f"Erro no login: {e}")
        return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/forgot_password', methods=['POST'])
def forgot_password():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor()
    try:
        data = request.json
        email = data['email']
        cursor.execute("SELECT id FROM usuarios WHERE email = %s", (email,))
        user_id_row = cursor.fetchone()
        if not user_id_row:
            return jsonify({'sucesso': 'Se o e-mail existir, o link foi enviado.'}), 200
        user_id = user_id_row[0]
        token = uuid.uuid4().hex
        expiration = datetime.now() + timedelta(hours=1)
        cursor.execute("DELETE FROM password_resets WHERE user_id = %s", (user_id,))
        sql = "INSERT INTO password_resets (user_id, token, expiracao) VALUES (%s, %s, %s)"
        cursor.execute(sql, (user_id, token, expiration))
        conn.commit()
        enviado = enviar_email_redefinicao(email, token)
        if not enviado:
            print("AVISO: O envio de e-mail falhou. O token está salvo no banco de dados.")
        return jsonify({'sucesso': 'Link de redefinição enviado.'}), 200
    except Error as e:
        conn.rollback()
        print(f"Erro ao solicitar redefinição: {e}")
        return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/reset_password', methods=['POST'])
def reset_password():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor()
    try:
        data = request.json
        token = data['token']
        new_password = data['new_password']
        sql = "SELECT user_id FROM password_resets WHERE token = %s AND expiracao > NOW()"
        cursor.execute(sql, (token,))
        token_record = cursor.fetchone()
        if not token_record:
            return jsonify({'erro': 'Token inválido ou expirado.'}), 404
        user_id = token_record[0]
        hashed_password = hash_password(new_password)
        cursor.execute("UPDATE usuarios SET senha_hash = %s WHERE id = %s", (hashed_password, user_id))
        cursor.execute("DELETE FROM password_resets WHERE token = %s", (token,))
        conn.commit()
        return jsonify({'sucesso': 'Senha redefinida com sucesso.'}), 200
    except Error as e:
        conn.rollback()
        print(f"Erro ao redefinir senha: {e}")
        return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/user/info', methods=['GET'])
def get_user_info():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT nome, email FROM usuarios LIMIT 1")
        user = cursor.fetchone()
        if user:
            return jsonify({'nome': user['nome'], 'email': user['email']}), 200
        else:
            return jsonify({'nome': 'Convidado'}), 200
    except Error as e:
        print(f"Erro ao buscar info do usuário: {e}")
        return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/logout', methods=['POST'])
def logout():
    session.pop('user_id', None)
    return jsonify({'sucesso': 'Sessão encerrada'}), 200

# --- Rotas de Gestão de Vouchers ---
@app.route('/evento', methods=['POST'])
def cadastrar_evento():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor()
    try:
        data = request.json
        sql = """INSERT INTO eventos 
                 (nome, data_evento, data_validade, tipo_bebida, tipo_acesso) 
                 VALUES (%s, %s, DATE_ADD(%s, INTERVAL 30 DAY), %s, %s)"""
        tipo_bebida = data.get('tipo_bebida', 'com_bebida')
        tipo_acesso = data.get('tipo_acesso', 'externo')
        cursor.execute(sql, (data['nome'], data['data'], data['data'], tipo_bebida, tipo_acesso))
        conn.commit()
        return jsonify({
            'sucesso': 'Evento cadastrado', 
            'id': cursor.lastrowid,
            'tipo_bebida': tipo_bebida,
            'tipo_acesso': tipo_acesso
        }), 201
    except Error as e:
        conn.rollback()
        print(f"ERRO AO CADASTRAR EVENTO: {e}")
        return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/vouchers/gerar', methods=['POST'])
def gerar_vouchers_endpoint():
    conn = get_db_connection()
    if conn is None: 
        return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        data = request.json
        if not data: return jsonify({'erro': 'Dados não fornecidos'}), 400
        evento_id = data.get('evento_id')
        quantidade = data.get('quantidade')
        if not evento_id: return jsonify({'erro': 'ID do evento é obrigatório'}), 400
        if not quantidade or quantidade <= 0: return jsonify({'erro': 'Quantidade deve ser maior que zero'}), 400
        
        cursor.execute("SELECT id, nome, tipo_bebida, tipo_acesso FROM eventos WHERE id = %s", (evento_id,))
        evento = cursor.fetchone()
        if not evento: return jsonify({'erro': f'Evento não encontrado (ID: {evento_id})'}), 404
        
        try:
            nome_base = criar_slug_para_codigo(evento['nome'])
            cursor.execute("""
                SELECT COALESCE(MAX(CAST(SUBSTRING(codigo, LOCATE('_', codigo) + 1) AS UNSIGNED)), 0) + 1 as proximo_numero
                FROM vouchers 
                WHERE codigo LIKE %s
            """, (f"{nome_base}_%",))
            
            resultado = cursor.fetchone()
            proximo_numero = int(resultado['proximo_numero']) if resultado else 1
            
            for i in range(quantidade):
                codigo = f"{nome_base}_{proximo_numero:06d}"
                cursor.execute("""
                    INSERT INTO vouchers (codigo, evento_id, status, criado_em)
                    VALUES (%s, %s, 'ativo', NOW())
                """, (codigo, evento_id))
                proximo_numero += 1
            
            conn.commit()
            
        except Error as e:
            conn.rollback()
            return jsonify({'erro': f'Erro ao gerar vouchers: {str(e)}'}), 500
        
        sql_query = """
        SELECT
            v.id, v.codigo, e.nome AS nome_evento,
            DATE_FORMAT(e.data_evento, '%d/%m/%Y') AS data_formatada,
            DATE_FORMAT(v.criado_em, '%d/%m/%Y') AS data_criacao,
            DATE_FORMAT(e.data_validade, '%d/%m/%Y') AS data_expiracao,
            e.tipo_bebida, e.tipo_acesso
        FROM vouchers v
        INNER JOIN eventos e ON v.evento_id = e.id
        WHERE v.evento_id = %s
        ORDER BY v.id DESC LIMIT %s
        """
        cursor.execute(sql_query, (evento_id, quantidade))
        vouchers_gerados = cursor.fetchall()
        
        return jsonify({
            'sucesso': f'{quantidade} vouchers gerados com sucesso para o evento "{evento["nome"]}".',
            'vouchers': vouchers_gerados,
            'tipo_bebida': evento.get('tipo_bebida'),
            'tipo_acesso': evento.get('tipo_acesso')
        }), 200
    except Exception as e:
        conn.rollback()
        print(f"❌ ERRO GERAL AO GERAR VOUCHERS: {e}")
        return jsonify({'erro': f'Erro interno: {str(e)}'}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/debug/evento/<int:evento_id>', methods=['GET'])
def debug_evento(evento_id):
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT id, nome, data_evento, data_validade, criado_em, tipo_bebida, tipo_acesso FROM eventos WHERE id = %s", (evento_id,))
        evento = cursor.fetchone()
        if evento:
            return jsonify({'encontrado': True, 'evento': evento}), 200
        return jsonify({'encontrado': False, 'mensagem': f'Evento com ID {evento_id} não existe'}), 404
    except Error as e: return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/relatorios', methods=['GET'])
def relatorio_eventos():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.callproc('RelatorioEventos')
        relatorio = []
        for result in cursor.stored_results():
            if result.description is not None:
                relatorio = result.fetchall()
                break 
        return jsonify(relatorio), 200
    except Error as e:
        print(f"ERRO CRÍTICO AO CHAMAR RelatorioEventos: {e}")
        return jsonify({'erro': 'Erro interno ao processar relatório.'}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/eventos', methods=['GET'])
def listar_eventos():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT id, nome, tipo_bebida, tipo_acesso FROM eventos ORDER BY id DESC")
        eventos = cursor.fetchall()
        return jsonify(eventos), 200
    except Error as e:
        print(f"ERRO AO LISTAR EVENTOS: {e}")
        return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/vouchers/<int:evento_id>', methods=['GET'])
def acessar_vouchers(evento_id):
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        sql_query = """
        SELECT
            v.id, v.codigo, e.nome AS nome_evento,
            DATE_FORMAT(e.data_evento, '%%d/%%m/%%Y') AS data_formatada,
            DATE_FORMAT(v.criado_em, '%%d/%%m/%%Y') AS data_criacao,
            DATE_FORMAT(e.data_validade, '%%d/%%m/%%Y') AS data_expiracao,
            e.tipo_bebida, e.tipo_acesso
        FROM vouchers v
        INNER JOIN eventos e ON v.evento_id = e.id
        WHERE v.evento_id = %s ORDER BY v.criado_em DESC
        """
        cursor.execute(sql_query, (evento_id,))
        vouchers_existentes = cursor.fetchall()
        if not vouchers_existentes:
            return jsonify({'erro': 'Nenhum voucher encontrado para este evento'}), 404
        return jsonify({'sucesso': 'Vouchers encontrados.', 'vouchers': vouchers_existentes}), 200
    except Error as e:
        print(f"ERRO AO ACESSAR VOUCHERS: {e}")
        return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/voucher/validar', methods=['POST'])
def validar_voucher():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        codigo = request.json.get('codigo')
        if not codigo: return jsonify({'erro': 'Código do voucher não fornecido'}), 400
        cursor.callproc('ValidarVoucher', [codigo])
        result = None
        for r in cursor.stored_results():
            result = r.fetchone()
        if result:
            status = result['status']
            evento_nome = result.get('evento_nome')
            response = {'status': status}
            if evento_nome: response['evento_nome'] = evento_nome
            if status == 'sucesso': return jsonify(response), 200
            elif status == 'voucher_nao_encontrado': return jsonify(response), 404
            else: return jsonify(response), 400
        return jsonify({'status': 'erro_interno', 'detalhe': 'Nenhum resultado'}), 500
    except Error as e:
        print(f"ERRO AO VALIDAR VOUCHER: {e}")
        return jsonify({'erro': str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

# --- Rotas para Devolução de Vouchers ---
@app.route('/api/eventos-devolucao', methods=['GET'])
def eventos_devolucao():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("""
            SELECT 
                e.id, e.nome as evento, DATE_FORMAT(e.data_evento, '%d/%m/%Y') as data_evento,
                COUNT(v.id) as total,
                SUM(CASE WHEN v.status = 'usado' THEN 1 ELSE 0 END) as usados,
                SUM(CASE WHEN v.status = 'ativo' THEN 1 ELSE 0 END) as disponiveis,
                e.tipo_bebida, e.tipo_acesso
            FROM eventos e
            LEFT JOIN vouchers v ON e.id = v.evento_id
            GROUP BY e.id ORDER BY e.data_evento DESC
        """)
        eventos = cursor.fetchall()
        eventos_com_devolucao = []
        for evento in eventos:
            disponiveis_int = int(evento['disponiveis'] or 0)
            devolucao_maxima = max(1, int(disponiveis_int * 0.1)) if disponiveis_int > 0 else 0
            eventos_com_devolucao.append({
                'id': evento['id'], 'nome': evento['evento'], 'evento': evento['evento'],
                'data': evento['data_evento'], 'data_evento': evento['data_evento'],
                'total_vouchers': int(evento['total'] or 0), 'usados': int(evento['usados'] or 0),
                'disponiveis': disponiveis_int, 'devolucao_maxima': devolucao_maxima,
                'tipo_bebida': evento.get('tipo_bebida', 'com_bebida'), 'tipo_acesso': evento.get('tipo_acesso', 'externo')
            })
        return jsonify(eventos_com_devolucao), 200
    except Error as e:
        print(f"Erro ao buscar eventos para devolução: {e}")
        return jsonify({'erro': 'Erro interno do servidor'}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/api/devolucoes', methods=['POST'])
def registrar_devolucao():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        data = request.json
        evento_id = data.get('evento_id')
        quantidade = data.get('quantidade')
        data_devolucao = data.get('data_devolucao')
        responsavel = data.get('responsavel')
        observacoes = data.get('observacoes', '')

        if not evento_id or not quantidade or not data_devolucao or not responsavel:
            return jsonify({'erro': 'Dados incompletos'}), 400

        cursor.execute("SELECT id, nome FROM eventos WHERE id = %s", (evento_id,))
        if not cursor.fetchone(): return jsonify({'erro': 'Evento não encontrado'}), 404

        cursor.execute("SELECT COUNT(*) as disponiveis FROM vouchers WHERE evento_id = %s AND status = 'ativo'", (evento_id,))
        resultado = cursor.fetchone()
        disponiveis = resultado['disponiveis'] if resultado else 0
        devolucao_maxima = max(1, int(disponiveis * 0.1))

        if quantidade > devolucao_maxima or quantidade > disponiveis:
            return jsonify({'erro': 'Quantidade inválida ou acima do limite permitido'}), 400

        conn.autocommit = True
        cursor.execute("INSERT INTO devolucoes (evento_id, quantidade, data_devolucao, responsavel, observacoes) VALUES (%s, %s, %s, %s, %s)", 
                       (evento_id, quantidade, data_devolucao, responsavel, observacoes))
        devolucao_id = cursor.lastrowid

        cursor.execute("SELECT id FROM vouchers WHERE evento_id = %s AND status = 'ativo' LIMIT %s", (evento_id, quantidade))
        vouchers = cursor.fetchall()
        voucher_ids = [v['id'] for v in vouchers]

        if voucher_ids:
            placeholders = ', '.join(['%s'] * len(voucher_ids))
            query = f"UPDATE vouchers SET status = 'devolvido', data_devolucao = %s, responsavel_devolucao = %s WHERE id IN ({placeholders})"
            cursor.execute(query, [data_devolucao, responsavel] + voucher_ids)

        return jsonify({'success': True, 'id': devolucao_id, 'message': 'Devolução registada com sucesso!'}), 200
    except Error as e:
        print(f"Erro ao registrar devolução: {e}")
        return jsonify({'erro': 'Erro interno do servidor'}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/api/devolucoes', methods=['GET'])
def historico_devolucoes():
    conn = get_db_connection()
    if conn is None: return jsonify({'erro': 'Falha na conexão com o banco de dados'}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("""
            SELECT d.*, e.nome as evento_nome, DATE_FORMAT(d.data_devolucao, '%d/%m/%Y') as data_devolucao_formatada,
                   DATE_FORMAT(d.data_registro, '%d/%m/%Y %H:%i') as data_registro_formatada
            FROM devolucoes d JOIN eventos e ON d.evento_id = e.id ORDER BY d.data_registro DESC
        """)
        return jsonify(cursor.fetchall()), 200
    except Error as e:
        return jsonify({'erro': 'Erro interno do servidor'}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.route('/api/eventos-cadastrados', methods=['GET'])
def eventos_cadastrados():
    return listar_eventos()

if __name__ == '__main__':
    # Em produção (Azure), o Azure utiliza o gunicorn para chamar o objeto 'app', ignorando esta linha.
    app.run(debug=True, port=5000)
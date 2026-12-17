FROM python:3.12-slim

WORKDIR /srv

COPY packages/db/requirements.txt ./db-requirements.txt
RUN pip install --no-cache-dir -r db-requirements.txt

COPY apps/api/requirements.txt ./api-requirements.txt
RUN pip install --no-cache-dir -r api-requirements.txt

COPY packages/db ./packages/db
COPY apps/api ./apps/api

# Lets `import db_models` resolve from the installed package dir.
ENV PYTHONPATH=/srv/packages/db

WORKDIR /srv/apps/api

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
